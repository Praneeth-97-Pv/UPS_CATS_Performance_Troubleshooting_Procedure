(function () {

    var CASE_TABLE = 'u_cats_demo_case';
    var TASK_TABLE = 'u_cats_demo_task';

    if (gs.getProperty('instance_name') !== 'dev530687') {

        gs.print('STOP: Development instance required.');
        return;
    }

    var cs = new GlideRecordSecure(CASE_TABLE);
    var tc = new GlideRecordSecure(TASK_TABLE);

    // Validate tables and columns

    if (!cs.isValid() || !tc.isValid()) {

        gs.print('STOP: Custom tables unavailable.');
        return;
    }

    var caseFields = [
        'u_number',
        'u_short_description',
        'u_priority'
    ];

    var taskFields = [
        'u_number',
        'u_short_description',
        'u_parent_case'
    ];

    for (var a = 0; a < caseFields.length; a++) {

        if (!cs.isValidField(caseFields[a])) {

            gs.print('STOP: Missing case field: ' +
                caseFields[a]);

            return;
        }
    }

    for (var b = 0; b < taskFields.length; b++) {

        if (!tc.isValidField(taskFields[b])) {

            gs.print('STOP: Missing task field: ' +
                taskFields[b]);

            return;
        }
    }

    // Create or retrieve sample customer case

    var CASE_SYS_ID;

    if (cs.get('u_number', 'CS0001001')) {

        CASE_SYS_ID = cs.getUniqueValue();

    } else {

        cs.initialize();

        if (!cs.canCreate()) {

            gs.print('STOP: Case creation not authorized.');
            return;
        }

        cs.setValue('u_number', 'CS0001001');

        cs.setValue('u_short_description',
            'CATS Shipment Delivery Delay');

        cs.setValue('u_priority', 1);

        CASE_SYS_ID = cs.insert();

        if (!CASE_SYS_ID) {

            gs.print('STOP: Case creation failed.');
            return;
        }
    }

    // Create five sample tasks

    var names = [

        'Validate Shipment Tracking',

        'Investigate Delivery Delay',

        'Review Voyage Integration',

        'Coordinate Logistics Operations',

        'Review Customer Appeal'
    ];

    var numbers = [];

    for (var i = 0; i < names.length; i++) {

        var number = 'CSTASK001000' + (i + 1);

        numbers.push(number);

        var task = new GlideRecordSecure(TASK_TABLE);

        task.addQuery('u_number', number);
        task.addQuery('u_parent_case', CASE_SYS_ID);
        task.setLimit(1);
        task.query();

        if (!task.next()) {

            task.initialize();

            if (!task.canCreate()) {

                gs.print('STOP: Task creation not authorized.');
                return;
            }

            task.setValue('u_number', number);

            task.setValue('u_short_description', names[i]);

            task.setValue('u_parent_case', CASE_SYS_ID);

            if (!task.insert()) {

                gs.print('STOP: Task creation failed.');
                return;
            }
        }
    }

    // Existing database retrieval logic

    gs.print('=== BEFORE OPTIMIZATION ===');

    var tasks = new GlideRecordSecure(TASK_TABLE);

    tasks.addQuery('u_parent_case', CASE_SYS_ID);

    tasks.addQuery('u_number', 'IN', numbers.join(','));

    tasks.orderBy('u_number');

    tasks.setLimit(5);

    tasks.query();

    var lookups = 1;
    var count = 0;

    while (tasks.next()) {

        var parent = new GlideRecordSecure(CASE_TABLE);

        lookups++;

        if (!parent.get(CASE_SYS_ID)) {

            gs.print('STOP: Parent case unavailable.');
            return;
        }

        count++;

        gs.print('Task: ' + tasks.getValue('u_number') +

            ' | Case priority: ' +

            parent.getValue('u_priority'));
    }

    gs.print('Total tasks: ' + count);

    gs.print('Explicit retrieval operations: ' + lookups);

    gs.print('CASE_SYS_ID=' + CASE_SYS_ID);

    if (count !== 5) {

        gs.print('WARNING: Expected five readable tasks.');
    }

})();
