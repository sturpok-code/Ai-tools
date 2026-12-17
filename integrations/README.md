# Infrastructure data sources

MI Tools is a reporting pilot. Run against fictional/sandbox data until the organisation approves the data flow, scope and security. These are adapters for exported snapshots, not monitoring agents. They do not scan networks, make equipment changes, approve updates, disable accounts, send notifications, or launch scripts from the web app. No external monitoring credentials are stored in the API. Do not copy production endpoints, tokens or records into this public repository.

## Use

1. An authorised operator obtains a scoped export using the existing system and its permissions. Record the UTC reporting date, collection window and population separately. Ensure the monitored population is complete for the intended review.
2. Select the corresponding workflow in the web interface and import a JSON envelope of at most 1 MiB. The converter runs locally in the browser. Inspect the resulting text, confirm the scope and date, and select Review. Only the resulting text goes to the review API. Alternatively, `node integrations/convert.mjs infra.intune private-snapshot.json` prints the normalized lines locally. Protect console output and exports.
3. Only structured workflows listed below support JSON. You can paste approved pipe- or tab-separated rows for every structured workflow. Do not include headers. Missing data, mismatched snapshots and partial paginated results are rejected where detectable. Exports are not cryptographically attested. Role and license checks govern the review API; they do not prove source ACLs.

| Project | License | Supported integration |
|---|---|---|
| [Microsoft Graph PowerShell](https://github.com/microsoftgraph/msgraph-sdk-powershell) | MIT | Optional read-only Intune collector and Graph response adapter |
| [Windows Exporter](https://github.com/prometheus-community/windows_exporter) | MIT | Join three operator-prepared Prometheus vectors of CPU/memory/disk utilization |
| [Blackbox Exporter](https://github.com/prometheus/blackbox_exporter) | Apache-2.0 | Certificate expiry and probe-success vectors |
| [NetBox](https://github.com/netbox-community/netbox) | Apache-2.0 | Scoped device-list snapshot to IT asset inventory |
| [Network UPS Tools](https://github.com/networkupstools/nut) | Multiple licenses including GPL | UPS status text snapshot |
| [ERPNext](https://github.com/frappe/erpnext) | GPL-3.0 | Normalized maintenance-task report export |
| [iTop](https://github.com/Combodo/iTop) | Open source, review distribution terms | Export scoped inventory as ID, department, status; manual TSV route |
| [WSUS](https://learn.microsoft.com/en-us/powershell/module/updateservices/get-wsuscomputer) | Microsoft product/module | Approved report with needed/failed update counts |

These external projects remain independent. No third-party source code has been vendored or relicensed. Deploy and maintain them per the upstream licensing and security instructions. Native integration with iTop and automatic WSUS/ERPNext fetching are future work.

## Snapshot envelopes

All examples are fictional. All `asOf` fields are UTC dates. JSON adapters require the indicated mode and at most 500 rows. Identifiers must be single-line text without pipes or tabs. For Prometheus joins the administrator supplies a stable **asset** label from an approved recording rule or export. Existing exporters do not universally provide this label. Select the same assets and collection time for every vector. No user-supplied query runs from MI Tools.

### Intune (`infra.intune`)

```json
{"mode":"intune","asOf":"2027-01-12","data":{"value":[{"deviceName":"Test PC","operatingSystem":"Windows","osVersion":"10.0.19045","complianceState":"noncompliant","lastSyncDateTime":"2027-01-10T09:00:00Z"}]}}
```

[Graph managed-device schema](https://learn.microsoft.com/en-us/graph/api/resources/intune-devices-manageddevice?view=graph-rest-1.0) and [PowerShell cmdlet](https://learn.microsoft.com/en-us/powershell/module/microsoft.graph.devicemanagement/get-mgdevicemanagementmanageddevice). The scope `DeviceManagementManagedDevices.Read.All` is broad. Use only admin-approved delegated permissions and a restricted sandbox operator. The optional `export-intune.ps1` accepts explicit approved managed-device IDs in an existing delegated Graph session and never requests consent or elevates privileges. Examples require actual sandbox record IDs and a new private destination path. The collector has not been run against live Graph or Windows PowerShell in this environment. Graph partial responses with a next link are rejected; combine only approved relevant records and do not silently omit pages.

### WSUS (`infra.updates`)

```json
{"mode":"wsus","asOf":"2027-01-12","data":[{"device":"Test PC","lastReported":"2027-01-11","needed":2,"failed":1}]}
```

Map an approved WSUS computer update report into the fields above. Counts must use the same agreed update scope, e.g. Critical and Security classifications. Use the actual last status report date and failed/needed counts rather than assuming a recently seen device is compliant. `Get-WsusComputer` can help select a scoped computer population. No approval or installation commands are included.

### Windows Exporter / Prometheus (`infra.health`)

```json
{"mode":"prometheus-health","asOf":"2027-01-12","cpu":{"status":"success","data":{"resultType":"vector","result":[{"metric":{"asset":"Test server"},"value":[1799712000,"73"]}]}},"memory":{"status":"success","data":{"resultType":"vector","result":[{"metric":{"asset":"Test server"},"value":[1799712000,"81"]}]}},"disk":{"status":"success","data":{"resultType":"vector","result":[{"metric":{"asset":"Test server"},"value":[1799712000,"92"]}]}}}
```

Use existing monitoring queries with a percentage unit (0–100), e.g. CPU utilization over the approved interval, memory used and the largest selected disk utilization per asset. The three vector populations must match. Values must be finite and dated the declared UTC day. The adapter does not validate recording-rule semantics or sampling interval. [Prometheus HTTP API](https://prometheus.io/docs/prometheus/latest/querying/api/).

### Blackbox Exporter (`infra.certificates`)

```json
{"mode":"prometheus-certs","asOf":"2027-01-12","warningDays":30,"expiry":{"status":"success","data":{"resultType":"vector","result":[{"metric":{"asset":"Test HTTPS"},"value":[1799712000,"1801440000"]}]}},"success":{"status":"success","data":{"resultType":"vector","result":[{"metric":{"asset":"Test HTTPS"},"value":[1799712000,"1"]}]}}}
```

Use approved certificate-expiry and probe-success query results with the same asset labels. Expiry is Unix seconds, probe success is 1. Failed probes and missing expiry are rejected. Review failed probes separately in the existing monitoring system. Certificate date review is not validation of trust chains or TLS settings.

### Network UPS Tools (`infra.ups`)

```json
{"mode":"nut","asOf":"2027-01-12","asset":"Test UPS","requiredMinutes":30,"data":"battery.charge: 95\nbattery.runtime: 1800\nups.status: OL"}
```

The `data` field is already collected text from the read-only NUT status interface. Runtime seconds convert to minutes. Required runtime is operator-supplied. Estimates depend on observed load, condition and device capabilities. Do not rely on this tool for electrical safety.

### ERPNext (`maint.schedule`)

```json
{"mode":"erpnext","asOf":"2027-01-12","complete":true,"noticeDays":14,"data":{"data":[{"asset_task":"Test asset / inspection","next_due_date":"2027-02-20"}]}}
```

Use a scoped Asset Maintenance export and map each approved maintenance task to `asset_task` and `next_due_date`. This is a normalized report schema, not a promise that every ERPNext version returns those names. Confirm dates with the approved plan. The `complete` field is an operator attestation. [Asset Maintenance](https://docs.frappe.io/erpnext/asset-maintenance).

### NetBox (`it.assets`)

```json
{"mode":"netbox","asOf":"2027-01-12","data":{"count":1,"next":null,"previous":null,"results":[{"name":"Test switch","site":{"name":"Test site"},"status":{"value":"active"}}]}}
```

Use an authorised device-list REST API export limited to the intended scope. The adapter rejects paginated results; prepare a complete scoped export with the stated count. Requires MI.IT rather than MI.Infrastructure. Site is mapped into the inventory location/department column. [NetBox REST API](https://netbox.readthedocs.io/en/stable/integrations/rest-api/).
