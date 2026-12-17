# MI Tools licensing options

**For discussion only.** This guide grants no rights and selects no licence for MI Tools. Each row describes a separate possible choice. The examples below are inactive.

## If a supplier modifies MI Tools and delivers a copy to a customer

| Candidate and full text | What the supplier would need to consider |
| --- | --- |
| [MIT](https://spdx.org/licenses/MIT.html) | The supplier can keep its changes private. It must include the copyright and permission notices in copies or substantial portions. |
| [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) | The supplier can keep its changes private. It must include the licence, mark modified files, preserve applicable notices and carry forward relevant NOTICE attributions when present. Contributors grant express patent rights within the licence’s scope. |
| [GPL v3 only](https://spdx.org/licenses/GPL-3.0-only.html) | The supplier must distribute the covered modified work under GPL v3, preserve notices and identify changes. When conveying binaries, it must provide corresponding source to recipients through an allowed method. |
| [GPL v3 or later](https://spdx.org/licenses/GPL-3.0-or-later.html) | Recipients can choose GPL v3 or a later version published by the Free Software Foundation. If they use v3, the same v3 obligations above apply. |

All four allow commercial use. For GPL v3, the distinction between running software and delivering copies matters. Review the browser bundle separately from the hosted API because users receive a copy of the JavaScript.

## Example package metadata

After the rights holder chooses, the corresponding npm field would be one of the following. These examples do not change either package manifest.

| Choice | Example field |
| --- | --- |
| MIT | `"license": "MIT"` |
| Apache 2.0 | `"license": "Apache-2.0"` |
| GPL v3 only | `"license": "GPL-3.0-only"` |
| GPL v3 or later | `"license": "GPL-3.0-or-later"` |

Before adopting a choice, confirm who owns the code and which components it covers. Check third-party notices and compatibility for the server and redistributed web dependencies. Software licensing is separate from the Entra roles and product assignments that control employee access.
