"""Offline Chromium checks. Run from the repository root after building web."""
import csv
import io
import os
import shutil
import subprocess
import tempfile
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ORIGIN = "https://review.invalid"
PUBLIC = Path("web/public").resolve()


def expected(source):
    # Independent decimal oracle, including duplicate detection and blank lines.
    seen = set()
    rows = []
    for line, text in enumerate(source.splitlines(), 1):
        if not text:
            continue
        label, number, net, rate = text.split("|")
        key = (label.casefold(), number.casefold())
        amount = Decimal(net.replace(",", "."))
        tax = (amount * Decimal(rate) / 100).quantize(Decimal("0.01"), ROUND_HALF_UP)
        rows.append(dict(line=line, label=label, evidence=text, vat=str(tax),
                         gross=f"{amount + tax:.2f}", duplicate=key in seen))
        seen.add(key)
    return rows


def verify_batch(port):
    """Cover 102 net amounts and rates in one real HTTP request."""
    import json
    from urllib.request import Request, urlopen

    source = "\n".join(f"Sample|A{i}|{i*30}.{i:02}|{i%101}" for i in range(100))
    source += "\nNorth|A1|100.00|21\nNorth|a1|125.50|21"
    request = Request(f"http://127.0.0.1:{port}/review",
                      json.dumps(dict(task="finance.vat", source=source)).encode(),
                      {"Authorization": "Bearer fixture", "Content-Type": "application/json"})
    with urlopen(request, timeout=10) as response:
        rows = json.load(response)["items"]
    assert rows == expected(source)
    print("All 102 API rows match independent decimal calculations")


def review(page, source):
    rows = expected(source)
    page.locator("input[type=file]").set_input_files(
        dict(name="invoices.txt", mimeType="text/plain", buffer=source.encode()))
    expect(page.locator("#source")).to_have_value(source)
    with page.expect_response(ORIGIN + "/review") as response:
        page.get_by_role("button", name="Review text", exact=True).click()
    actual = response.value
    assert actual.request.post_data_json == dict(task="finance.vat", source=source)
    assert actual.status == 200, actual.text()
    assert actual.json()["items"] == rows, actual.text()
    findings = page.locator("section").filter(has=page.locator("strong"))
    expect(findings).to_have_count(len(rows))
    table = [["line", "vat", "gross", "duplicate"]]
    for i, row in enumerate(rows):
        heading = f"#{row['line']} · {row['label']} · VAT {row['vat']} · Gross {row['gross']}"
        if row["duplicate"]:
            heading += " · Possible duplicate"
        expect(findings.nth(i).locator("strong")).to_have_text(heading)
        expect(findings.nth(i).locator("p")).to_have_text(row["evidence"])
        table.append([str(row[k]).lower() for k in table[0]])
    with page.expect_download() as download:
        page.get_by_text("Save CSV by input row", exact=True).click()
    assert list(csv.reader(io.StringIO(download.value.path().read_text()))) == table
    print("API, display and CSV agree", table)


def run(browser, port, fixture):
    page = browser.new_page(locale="en-GB")
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def route(request):
        url = request.request.url
        if not url.startswith(ORIGIN + "/"):
            errors.append(url)
            return request.abort()
        path = urlsplit(url).path
        requests.append(path)
        if path in ("/access", "/review"):
            result = page.request.post(f"http://127.0.0.1:{port}{path}",
                headers={"Authorization": request.request.headers["authorization"],
                         "Content-Type": request.request.headers["content-type"]},
                data=request.request.post_data_buffer)
            return request.fulfill(response=result)
        if path == "/config.json":
            return request.fulfill(json={key: f"{i}"*8 + ("-"+f"{i}"*4)*3 + "-" + f"{i}"*12
                                         for i, key in enumerate(("tenantId","clientId","apiId"),1)})
        root = fixture if fixture and (path == "/app.js" or path.startswith("/chunks/")) else PUBLIC
        asset = (root / (path.lstrip("/") or "index.html")).resolve()
        if not asset.is_relative_to(root) or not asset.is_file():
            return request.fulfill(status=404)
        return request.fulfill(path=asset, content_type="text/html" if path == "/" else "text/javascript")

    page.route("**/*", route)
    page.goto(ORIGIN)
    sign_in = page.get_by_text("Sign in with Microsoft", exact=True)
    expect(sign_in).to_be_visible()
    if not fixture:
        size = sum((PUBLIC / p.lstrip("/")).stat().st_size for p in set(requests) if p.endswith(".js"))
        assert 0 < size < 800_000, size
        print("Production startup JS bytes", size)
    else:
        sign_in.click()
        source = "North|A1|100.00|21\n\nNorth|a1|0.05|10\nWest|W2|18,49|0"
        review(page, source)
        review(page, source.replace("100.00", "125.50"))
        page.locator("#source").fill("North|A1|bad|21")
        page.get_by_text("Review text", exact=True).click()
        expect(page.get_by_text("Row 1, column 3", exact=False)).to_be_visible()
        expect(page.get_by_text("Save CSV by input row", exact=True)).to_have_count(0)
        assert not any(p.startswith("/chunks/pdf-") for p in requests)
        sheet = browser.new_page()
        sheet.set_content("<p>North|A1|100.00|21</p>")
        pdf = sheet.pdf()
        sheet.close()
        page.locator("input[type=file]").set_input_files(
            dict(name="invoice.pdf", mimeType="application/pdf", buffer=pdf))
        expect(page.locator("#source")).to_have_value("North|A1|100.00|21")
        assert any(p.startswith("/chunks/pdf-") for p in requests)
        page.get_by_text("Clear local session", exact=True).click()
        expect(sign_in).to_be_visible()
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        subprocess.run(["web/node_modules/.bin/esbuild", "web/app.js", "--bundle", "--minify",
                        "--splitting", "--format=esm", "--chunk-names=chunks/[name]-[hash]",
                        "--alias:@azure/msal-browser=./tests/browser/identity.js",
                        "--outdir="+temp], check=True)
        server = subprocess.Popen(["node", "tests/browser/server.mjs"], stdout=subprocess.PIPE,
                                  text=True, env={"PATH": os.environ["PATH"]})
        try:
            port = int(server.stdout.readline())
            verify_batch(port)
            browser = pw.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
            run(browser, port, None)
            run(browser, port, Path(temp).resolve())
            browser.close()
        finally:
            server.terminate()
            server.wait()
