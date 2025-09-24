function initSettingsPage() {
    function showMessage(elementId, message, isSuccess) {
        const messageDiv = document.getElementById(elementId);
        messageDiv.textContent = message;
        messageDiv.className = `mt-2 p-2 rounded-lg text-center ${
            isSuccess ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
        }`;
        messageDiv.classList.remove('hidden');
        setTimeout(() => {
            messageDiv.classList.add('hidden');
        }, 3000);
    }

    // Load saved settings when page loads
    document.addEventListener('DOMContentLoaded', () => {
        // Load automatic report settings
        const autoReportSettings = JSON.parse(localStorage.getItem('autoReportSettings') || '{}');
        document.getElementById('autoEmailReport').value = autoReportSettings.email || '';
        document.getElementById('enableAutoReport').checked = autoReportSettings.enabled || false;
        document.getElementById('reportFrequency').value = autoReportSettings.frequency || 'daily';
        document.getElementById('reportTime').value = autoReportSettings.time || '9';

        // Load delay settings
        const delayTemTanfeez = localStorage.getItem('delayTemTanfeez') || '';
        const delayJariTawseel = localStorage.getItem('delayJariTawseel') || '';

        document.getElementById('delayTemTanfeez').value = delayTemTanfeez;
        document.getElementById('delayJariTawseel').value = delayJariTawseel;

        // Load column preferences
        const columnSettings = JSON.parse(localStorage.getItem('overdueOrderColumns')) || {};
        const defaultColumns = [
            'orderNumber', 'status', 'orderDate', 'lastUpdate',
            'delayDays', 'sinceLastUpdate', 'policyNumber', 'city',
            'shippingCompany', 'country', 'notes'
        ];

        defaultColumns.forEach(col => {
            const checkbox = document.getElementById(`col_${col}`);
            if (checkbox) {
                checkbox.checked = columnSettings[col] !== false; // Default to true if not set
            }
        });
    });

    // Save delay settings
    document.getElementById('saveDelaySettingsBtn').addEventListener('click', () => {
        const delayTemTanfeez = document.getElementById('delayTemTanfeez').value;
        const delayJariTawseel = document.getElementById('delayJariTawseel').value;

        if (!delayTemTanfeez || !delayJariTawseel) {
            showMessage('delaySettingsMessage', '❌ يرجى ملء جميع الحقول', false);
            return;
        }

        localStorage.setItem('delayTemTanfeez', delayTemTanfeez);
        localStorage.setItem('delayJariTawseel', delayJariTawseel);
        showMessage('delaySettingsMessage', '✅ تم حفظ إعدادات مدد التأخير بنجاح', true);
    });

    // Save automatic report settings
    document.getElementById('saveAutoReportBtn').addEventListener('click', () => {
        const email = document.getElementById('autoEmailReport').value;
        const enabled = document.getElementById('enableAutoReport').checked;

        if (enabled && !email) {
            showMessage('autoReportMessage', '❌ يرجى إدخال البريد الإلكتروني', false);
            return;
        }

        const autoReportSettings = {
            email: email,
            enabled: enabled,
            frequency: document.getElementById('reportFrequency').value,
            time: document.getElementById('reportTime').value
        };
        localStorage.setItem('autoReportSettings', JSON.stringify(autoReportSettings));
        showMessage('autoReportMessage', '✅ تم حفظ إعدادات التقارير التلقائية بنجاح', true);
    });

    // Save column preferences
    document.getElementById('saveColumnsBtn').addEventListener('click', () => {
        const columnSettings = {};
        const columns = [
            'orderNumber', 'status', 'orderDate', 'lastUpdate',
            'delayDays', 'sinceLastUpdate', 'policyNumber', 'city',
            'shippingCompany', 'country', 'notes'
        ];

        columns.forEach(col => {
            const checkbox = document.getElementById(`col_${col}`);
            if (checkbox) {
                columnSettings[col] = checkbox.checked;
            }
        });

        localStorage.setItem('overdueOrderColumns', JSON.stringify(columnSettings));
        showMessage('columnsMessage', '✅ تم حفظ إعدادات الأعمدة بنجاح', true);
    });
}

// شغل الفنكشن مرة واحدة بس
initSettingsPage();
