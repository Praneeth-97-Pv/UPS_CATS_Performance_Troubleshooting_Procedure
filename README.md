# CATS – P1 Performance Troubleshooting Procedure

Customer Appeals Tracking System (CATS) | ServiceNow | Transportation, Logistics and Supply Chain

> **Scope:** Production-support procedure with demonstration evidence from a ServiceNow instance. The screenshots and synthetic comparisons support learning and validation; they do not establish a confirmed enterprise production incident, a real Voyage API response time, or a measured production latency reduction.

> **Execution safeguards:** Use approved production access, case IDs and scopes. Limit database reads, avoid repeating expensive queries, and obtain change approval before remediation. Custom sample tables and data belong in development only. Do not publish sensitive customer, shipment, credential, or internal instance information.

## Contents

- [Step 1: Incident Identification and Impact Analysis](#step-1)
- [Step 2: Agent Workspace Performance Assessment](#step-2)
- [Step 3: Transaction and Database Performance Analysis](#step-3)
- [Step 4: Server-Side Script and Case Data Assessment](#step-4)
- [Step 5: Existing Retrieval Logic and Baseline Performance](#step-5)
- [Step 6: Post-Optimization Script Execution](#step-6)
- [Step 7: Comparative Performance Validation](#step-7)
- [Step 8: Voyage Integration and API Performance Analysis](#step-8)
- [Step 9: Root Cause Validation and Remediation](#step-9)
- [Step 10: Performance Validation and Incident Resolution](#step-10)

## Production Issue Description and Business Impact

Customer Service agents using the CATS application experienced slow response times while accessing escalated customer cases, shipment tracking information, related tasks, and investigation details. This performance issue affected the timely handling of delivery exceptions, customer complaints, and shipment-related escalations, resulting in operational delays and potential impacts on customer service commitments. The objective is to identify the root cause of the performance issue, optimize application processing, validate system functionality and data accuracy, and restore normal business operations in accordance with agreed Service Level Agreements (SLAs).

### Incident Scope and Business Impact

This scenario is classified as a Priority 1 (P1) production incident, assuming it meets the organization's business impact and urgency criteria. The investigation focuses on Agent Workspace performance, database queries, server-side scripts, automated workflows, and Voyage integration. The primary goal is to maintain business continuity, ensure reliable shipment information, improve customer appeal resolution times, and minimize disruptions across Customer Service, Logistics, and Supply Chain Operations.

<a name="step-1"></a>

## Step 1: P1 Incident Identification and Impact Analysis

Investigate the CATS production performance issue, identify affected users and business processes, and evaluate the impact on customer appeals, shipment tracking, and logistics operations. Work with the respective support teams to resolve the issue, reduce operational disruptions, and restore normal application performance.

1. Open your ServiceNow instance, then navigate to All → Incident → All (or the equivalent incident workspace). Open the existing incident or create one according to the organization’s incident procedure.
2. Record application CATS, affected user groups, incident onset, business impact, affected case functions and examples reported by agents. Set priority according to the approved impact/urgency matrix.
3. Assign the application support team and notify the major incident manager, platform performance, Voyage integration and business operations owners. Start the approved incident bridge.
4. Review recent deployments, changes, environment events and integration activity. Record timestamps and relevant change references; do not assume the last deployment caused the problem.

<a name="step-2"></a>

## Step 2: CATS Agent Workspace Performance Assessment

Analyze the CATS Agent Workspace response times when accessing customer cases, shipment details, and related tasks. Establish baseline performance metrics and determine whether the delay is caused by browser-side processing, server-side execution, database queries, or external integrations.

1. Open CSM Agent Workspace using an authorized test or affected representative agent role. Open an approved CATS case with related tasks.
2. In Chrome or Edge, press F12, open Network, and clear existing entries. Reproduce the case opening once. Record request path, duration, HTTP status and slow requests. Do not export tokens or customer payloads.
3. In ServiceNow, navigate to All → System Logs → Transactions. Filter by the incident time window and the relevant request URL fragment from Network. Add response time, SQL time, SQL count and Business Rule time columns if available.
4. Record the exact URL fragment for Script 1. Compare one affected case and an unaffected operation. Do not repeatedly open cases during the P1 incident.

| Observation | Next investigation |
| --- | --- |
| Browser slow, server fast | Workspace client-side code, widgets and network |
| High SQL count/time | Script Includes, repeated database reads |
| High Business Rule time | Synchronous server-side logic |
| Slow Voyage request | Integration trace or provider response |

<a name="step-3"></a>

## Step 3: Production Transaction and Database Performance Analysis

Log in to the ServiceNow production instance and open the Application Navigator. Search for Scripts - Background under the System Definition module. Select the authorized CATS application scope or the Global scope, where applicable, before executing the JavaScript for transaction performance analysis.

Update the URL_FILTER parameter with the transaction URL identified during the CATS Agent Workspace performance assessment in Step 2. Copy and paste the transaction analysis script into the Scripts - Background editor and execute it. If no matching transactions are returned, verify the URL filter, incident timeframe, and access permissions. Review the execution results and capture the output for further performance analysis. Any values displayed as N/A indicate that the corresponding performance metrics are unavailable or inaccessible.

### Script 1: Application Performance Metrics Analysis

```javascript
(function () {

    var URL_FILTER = '';
    var MINUTES = 60;
    var LIMIT = 5;

    var gr = new GlideRecordSecure('syslog_transaction');

    if (!gr.isValid() ||
        !gr.isValidField('url') ||
        !gr.isValidField('sys_created_on')) {

        gs.print('STOP: Verify transaction table access.');
        return;
    }

    var cutoff = new GlideDateTime();
    cutoff.addSeconds(-MINUTES * 60);

    gr.addQuery('sys_created_on', '>=', cutoff.getValue());

    if (URL_FILTER) {
        gr.addQuery('url', 'CONTAINS', URL_FILTER);
    }

    gr.orderByDesc('sys_created_on');
    gr.setLimit(LIMIT);
    gr.query();

    function metric(fields) {

        for (var i = 0; i < fields.length; i++) {

            var field = fields[i];

            if (gr.isValidField(field) &&
                gr.getElement(field).canRead()) {

                var value = gr.getValue(field);

                if (value !== null && value !== '') {
                    return value;
                }
            }
        }

        return 'N/A';
    }

    var count = 0;

    gs.print(URL_FILTER
        ? '=== FILTERED TRANSACTION ANALYSIS ==='
        : '=== GENERAL TRANSACTION ANALYSIS ===');

    while (gr.next()) {

        count++;

        gs.print('Transaction: ' + count);

        gs.print('Response time: ' +
            metric(['response_time']) + ' ms');

        gs.print('SQL time: ' +
            metric(['sql_time']) + ' ms');

        gs.print('SQL count: ' +
            metric(['sql_count']));

        gs.print('Business Rule time: ' +
            metric(['business_rule_time', 'br_time']) + ' ms');

        gs.print('----------------------------');
    }

    gs.print('Transactions assessed: ' + count);

    if (count === 0) {
        gs.print('No matching readable transactions.');
    }

    gs.print('DONE: Read-only analysis completed.');

})();
```

### Script Execution Output

![ServiceNow general transaction analysis (five transactions; the CATS URL filter was not applied).](assets/01-transaction-analysis.png)
*ServiceNow general transaction analysis (five transactions; the CATS URL filter was not applied).*

<a name="step-4"></a>

## Step 4: Server-Side Script and Case Data Assessment

Identify repeated database queries and inefficient server-side scripts affecting CATS customer case processing. Select an affected production case and its related tasks to evaluate the existing code, identify performance bottlenecks, and establish a baseline for comparing results before and after optimization.

### Application Logic and Script Analysis

1. Navigate to All → System Definition → Script Includes. Filter for the CATS application scope or confirmed case-context component name. Inspect the code responsible for case details and related tasks.
2. Navigate to System Definition → Business Rules. Review rules on the CATS case table and relevant inherited task rules. Use existing production trace evidence; enable session debugging only when approved and safe.
3. Search for repeated calls to GlideRecordSecure/get/query inside loops, repeated Voyage calls, and synchronous logic blocking the case load. Confirm the N+1 pattern through the code/trace before treating it as the root cause.

### Production Case and Task Data Validation

1. In the production instance, open All → CSM → Cases, or enter sn_customerservice_case.list in the navigator if accessible. Select an approved affected case.
2. Open the related Tasks list. Select an existing case with readable related tasks; the example uses five. Do not create production records to match the sample output.
3. Copy its real Sys ID from the form menu (Copy sys_id where available) or sys_id in the record URL. Enter sn_customerservice_task.list and confirm the related records.
4. Verify the internal name of the Parent case reference using the System Dictionary or field Configure Dictionary option. It is set to parent_case in the examples; adjust PARENT_FIELD if your instance uses another field.
5. Record the case Sys ID and list of task numbers. Keep the same case, related-task scope, permissions, and ordering for Steps 5 and 6.

If CSM tables do not exist: Confirm the application tables and permissions with the platform owner. Do not create records or substitute tables. Step 7 can validate the retrieval logic without database access.

Approved case/task list, sanitized code excerpt, and trace identifying the repeated lookup. No actual root cause is confirmed until the evidence shows it.

### Repeated Database Query Analysis

The inefficient implementation retrieves related tasks once and retrieves the same parent case for every task. With five tasks, this models one task query plus five case retrievals. The optimized implementation retrieves the case once and reuses its priority in every iteration.

<a name="step-5"></a>

## Step 5: Existing Case Retrieval Logic and Baseline Performance Analysis

Navigate to Scripts - Background in the ServiceNow production instance and paste the existing case retrieval script into the editor. Update the CASE_SYS_ID parameter with the affected CATS customer case identified in Step 4 and verify that PARENT_FIELD references the correct parent case field. Once production execution is approved and system performance conditions are suitable, execute the script once and capture the results for baseline performance analysis. If execution could increase production load, review existing transaction logs and script execution traces instead.

### Script 2: Existing Database Query Execution Analysis

> **Configuration note:** This supplied script targets standard CSM tables. The captured Step 5 screenshot is from the custom CATS demonstration (u_cats_demo_case and u_cats_demo_task), not a confirmed execution of this exact CSM script. For a valid before/after comparison, use the same table schema, case, task set and access scope in both checks.

```javascript
(function () {
    var CASE_SYS_ID = '';
    var PARENT_FIELD = 'parent_case';
    if (!/^[a-f0-9]{32}$/i.test(CASE_SYS_ID)) {
        gs.print('STOP: Enter a valid Case Sys ID.'); return;
    }
    var tasks = new GlideRecordSecure('sn_customerservice_task');
    if (!tasks.isValid() || !tasks.isValidField(PARENT_FIELD)) {
        gs.print('STOP: Verify case task reference field.'); return;
    }
    tasks.addQuery(PARENT_FIELD, CASE_SYS_ID);
    tasks.orderBy('sys_id'); tasks.setLimit(20); tasks.query();
    var lookups = 1, count = 0;
    while (tasks.next()) {
        var cs = new GlideRecordSecure('sn_customerservice_case');
        lookups++;
        if (!cs.isValid() || !cs.get(CASE_SYS_ID)) {
            gs.print('STOP: Case unavailable or inaccessible.'); return;
        }
        count++;
        gs.print('Task: ' + tasks.getValue('number') +
            ' | Case priority: ' + cs.getValue('priority'));
    }
    gs.print('Total tasks: ' + count);
    gs.print('Explicit retrieval operations: ' + lookups);
})();
```

### Database Query Execution Results

![Custom CATS sample data: five tasks and six explicit retrieval operations (profile image and case Sys ID cropped out).](assets/02-before-optimization.png)
*Custom CATS sample data: five tasks and six explicit retrieval operations (profile image and case Sys ID cropped out).*

Analyze: The get() inside the loop repeats the parent case retrieval. This counts explicit retrieval calls, not physical SQL statements. If the script prints a STOP message, verify the Sys ID, table, field and permissions before proceeding.

### Performance Evidence

Capture the executed JavaScript output, related customer service tasks, case priority, and total retrieval operations. Record these results as the pre-optimization baseline for comparison with the improved retrieval logic. Maintain the execution evidence in the incident record and avoid unnecessary repeated script executions that could increase production system load.

<a name="step-6"></a>

## Step 6: Post-Optimization Script Execution

Navigate to Scripts - Background in the authorized ServiceNow instance. For a valid performance comparison, use the same case and reference field in the same table schema as Step 5. The supplied optimized demo script automatically selects case CS0001001 from the custom sample tables. The improved logic retrieves the parent case outside the loop, reducing repeated database retrievals. Capture the execution results and compare them with the baseline to validate performance improvement and data consistency.

### Script 3: After Optimization

> **Demonstration prerequisites:** This supplied optimized script uses custom tables u_cats_demo_case (u_number, u_priority) and u_cats_demo_task (u_number, u_parent_case). It selects demonstration case CS0001001. Do not use this demonstration as a substitute for an approved production CSM case query. Adapt both scripts to the same authorized schema before comparing retrieval counts.

```javascript
(function () {

    var CASE_TABLE = 'u_cats_demo_case';
    var TASK_TABLE = 'u_cats_demo_task';

    var CASE_NUMBER = 'CS0001001';

    var start = new Date().getTime();

    // Retrieve parent case once

    var cs = new GlideRecordSecure(CASE_TABLE);

    if (!cs.isValid() ||
        !cs.get('u_number', CASE_NUMBER)) {

        gs.print('STOP: Customer case unavailable.');
        return;
    }

    var CASE_SYS_ID = cs.getUniqueValue();

    var priority = cs.getValue('u_priority');

    var lookups = 1;
    var count = 0;

    // Retrieve all related tasks

    var tasks = new GlideRecordSecure(TASK_TABLE);

    if (!tasks.isValid() ||
        !tasks.isValidField('u_parent_case')) {

        gs.print('STOP: Verify case task table.');
        return;
    }

    tasks.addQuery('u_parent_case', CASE_SYS_ID);

    tasks.addQuery('u_number', 'IN',
        'CSTASK0010001,CSTASK0010002,CSTASK0010003,' +
        'CSTASK0010004,CSTASK0010005');

    tasks.orderBy('u_number');

    tasks.setLimit(5);

    tasks.query();

    lookups++;

    // Reuse parent case priority inside the loop

    while (tasks.next()) {

        count++;

        gs.print(

            'Task: ' + tasks.getValue('u_number') +

            ' | Case priority: ' + priority
        );
    }

    var end = new Date().getTime();

    gs.print('=== OPTIMIZED CASE RETRIEVAL ===');

    gs.print('Total tasks: ' + count);

    gs.print('Explicit retrieval operations: ' + lookups);

    gs.print('Execution time: ' + (end - start) + ' ms');

})();
```

### Post-Optimization Script Execution Results

![Custom CATS sample data: five tasks, two explicit retrieval operations, and 4 ms elapsed in the captured demonstration.](assets/03-after-optimization.png)
*Custom CATS sample data: five tasks, two explicit retrieval operations, and 4 ms elapsed in the captured demonstration.*

Validate: Compare task numbers and priority values against Step 5 when available. A difference requires investigation before deployment. Actual latency depends on the instance and cache. For five tasks, modeled calls change from six to two.

<a name="step-7"></a>

## Step 7: CATS Performance Optimization and Comparative Validation

Navigate to Scripts - Background in the authorized ServiceNow instance and execute Script 4 after obtaining the required approval. The script uses sample data to compare the existing and optimized retrieval logic without modifying database records or accessing external integrations. Review the execution results to validate retrieval reduction, processing logic, and data consistency before confirming the effectiveness of the optimization.

### Script 4: Comparative Script Execution and Optimization Analysis

```javascript
(function () {

    var tasks = [
        'CSTASK0010001',
        'CSTASK0010002',
        'CSTASK0010003',
        'CSTASK0010004',
        'CSTASK0010005'
    ];

    var before = [];
    var after = [];

    var calls = 0;

    function getCase() {

        calls++;

        return {

            number: 'CS0001001',

            priority: '1'
        };
    }

    function createRow(task, cs) {

        return {

            task: task,

            caseNumber: cs.number,

            priority: cs.priority
        };
    }

    // Before optimization

    for (var i = 0; i < tasks.length; i++) {

        before.push(createRow(tasks[i], getCase()));
    }

    var beforeCalls = calls + 1;

    // After optimization

    calls = 0;

    var cachedCase = getCase();

    for (var j = 0; j < tasks.length; j++) {

        after.push(createRow(tasks[j], cachedCase));
    }

    var afterCalls = calls + 1;

    // Compare results

    var equal =

        JSON.stringify(before) === JSON.stringify(after);

    var reduction =

        ((beforeCalls - afterCalls) /

        beforeCalls * 100).toFixed(2);

    // Print performance summary

    gs.print('=== CATS RETRIEVAL MODEL ===');

    gs.print('Mode: SIMULATED DATA (no database access)');

    gs.print('Tasks: ' + tasks.length);

    gs.print('Before modeled retrievals: ' + beforeCalls);

    gs.print('After modeled retrievals: ' + afterCalls);

    gs.print('Reduction: ' + reduction + '%');

    gs.print('Identical results: ' + equal);

})();
```

### Verified Simulated Output

![Synthetic retrieval-model comparison: no database access; identical modeled results.](assets/04-retrieval-model.png)
*Synthetic retrieval-model comparison: no database access; identical modeled results.*

| Measure | Before | After |
| --- | --- | --- |
| Modeled retrieval operations | 6 | 2 |
| Task rows | 5 | 5 |
| Data comparison | Same fields | Identical results: true |
| Modeled retrieval reduction | — | 66.67% |

<a name="step-8"></a>

## Step 8: Voyage Integration and API Performance Analysis

1. For outbound requests, open All → System Logs → Outbound HTTP Requests. Filter by the approved Voyage endpoint and incident period. Compare status, duration and request volume. For inbound Voyage requests, use transaction logs and the Scripted REST API trace instead.
2. Inspect the configured outbound REST Message and its GET method. Confirm the method is read-only, test data is approved, authentication is already configured, and the substitution variable is correct.
3. **For an actual Voyage HTTP test (separate from the simulated Script 5 below):** Configure the approved REST Message name, GET method, substitution variable and authorized test shipment ID in a real RESTMessageV2 probe. Run once with explicit approval. Do not send a request if no approved endpoint exists.

### Script 5: Voyage REST API Connectivity and Response Time Validation

> **Simulation note:** The supplied Script 5 evaluates a fixed sample response. It does not use the REST Message configuration described above, perform a network request, or measure endpoint latency. The 850 ms value is illustrative. A real connectivity test requires an approved outbound REST Message and measured request.

```javascript
(function () {

    // Simulated Voyage API response

    var response = {

        status: 200,

        elapsed: 850,

        shipment_id: 'SHIP1001'
    };

    var success = response.status >= 200 &&
                  response.status < 300;

    gs.print('=== VOYAGE CONNECTIVITY TEST ===');

    gs.print('Mode: SIMULATED RESPONSE');

    gs.print('HTTP status: ' + response.status);

    gs.print('Elapsed time: ' + response.elapsed + ' ms');

    gs.print('HTTP success: ' + success);

})();
```

### Reference Output

![Simulated Voyage response: HTTP 200 and 850 ms are fixed sample values, not an actual network request.](assets/05-voyage-response-model.png)
*Simulated Voyage response: HTTP 200 and 850 ms are fixed sample values, not an actual network request.*

Analyze: HTTP success does not prove a correct shipment payload. Compare the contract and baseline in authorized tooling. Socket inactivity timeout is not a guaranteed total request deadline. Do not log tokens or payloads.

<a name="step-9"></a>

## Step 9: Root Cause Validation and Performance Remediation

Use the actual trace and before/after test evidence to confirm which component causes the case-load delay. Do not declare the N+1 pattern the production root cause merely because the stand-alone demonstration improves the retrieval count.

| Evidence | Action if confirmed |
| --- | --- |
| Repeated case lookups in the trace | Move the case retrieval outside the loop in the affected Script Include. Reuse only the authorized attributes. |
| Synchronous blocking rules | Move optional work to a controlled async flow or event where ordering and failure handling allow. |
| Slow or repeated Voyage requests | Reuse per-request responses, defer optional requests and apply approved bounded retry logic where appropriate. |
| Workspace browser load is dominant | Remove unnecessary data loading, defer optional widgets and compare Network timings. |
| Playbook or AI guidance latency | Keep optional recommendations off the critical case-open path; preserve access and audit controls. |
| Higher migrated data volume (if deployed) | Review selectivity, query plans and mapping; coordinate any index changes with the platform owner. |

### Implement the permanent fix

1. Confirm the root cause with the application owner and incident manager. If a recent release caused the incident, consider an approved rollback or temporary mitigation that maintains core case operations.
2. Open the affected Script Include in the correct application scope. Record or export the original version through the approved change workflow. Use Script 3 as the retrieval pattern, not as a drop-in background-script deployment.
3. Test representative cases, task retrieval, agent permissions, playbooks, Voyage linkage, exception handling, and workflow behavior. Obtain emergency change approval as required.
4. Deploy through the approved change mechanism and monitor the affected Workspace, integration and workflow metrics. Restore the prior approved version if acceptance checks fail.

<a name="step-10"></a>

## Step 10: Performance Validation and Incident Resolution

1. Reopen the same representative cases in Agent Workspace and repeat the original Network timing capture. Rerun Script 1 using equivalent pre-change/post-change windows (for historical windows, use the Transactions list time filter).
2. Compare actual server response, SQL count, Business Rule time, browser end-to-end timing, HTTP error rate, and workflow backlog. Compare multiple representative transactions, not only the fastest record or the ten slowest results.
3. Verify the same task data and priority values. Validate complete case flow, customer access restrictions, Voyage response correctness, and Playbook.
4. Share evidence with the incident manager and business owner. Close the incident only after approved recovery, stable monitoring, and confirmation of normal service.

| Validation check | Closure condition |
| --- | --- |
| Workspace performance | Agreed CATS SLO met; no material regression |
| Case and task integrity | Same correct and authorized results |
| Voyage integration | Expected contract, successful retrieval and stable error rate |
| Security and workflows | No access-control bypass or incomplete case processing |
| Incident record | Confirmed cause, change ID, logs, screenshots, validation and approval |
