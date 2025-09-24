

/**
 * هذه الدالة تقوم بتحليل كائن الخطأ القادم من السيرفر
 * وتعرض الرسائل بشكل منظم وواضح للمستخدم.
 */
// ملف: ./users/add-user.js

/**
 * دالة جديدة مخصصة لترجمة رسالة خطأ كلمة المرور المعقدة
 */
function translatePasswordError(errorMessage) {
    // النص الذي نبحث عنه في رسالة الخطأ
    const passwordErrorPattern = "The field Password must match the regular expression";

    if (typeof errorMessage === 'string' && errorMessage.startsWith(passwordErrorPattern)) {
        // إذا كانت هذه هي رسالة الخطأ، قم بإرجاع قائمة الشروط بالعربية
        return `
            <div class="text-right">
                <strong>يجب أن تحتوي كلمة المرور على الشروط التالية:</strong>
                <ul class="list-disc list-inside mt-2">
                    <li>حرف كبير واحد على الأقل (A-Z)</li>
                    <li>حرف صغير واحد على الأقل (a-z)</li>
                    <li>رقم واحد على الأقل (0-9)</li>
                    <li>رمز خاص واحد على الأقل (@$!%*?&)</li>
                    <li>أن يتراوح طولها بين 8 و 20 حرفًا</li>
                </ul>
            </div>
        `;
    }
    // إذا لم تكن رسالة خطأ كلمة المرور، قم بإرجاع الرسالة الأصلية كما هي
    return errorMessage;
}


function formatErrorMessage(data) {
    // الحالة الأولى (الأكثر شيوعًا): وجود أخطاء تحقق مفصلة
    if (data && data.errors && typeof data.errors === 'object') {
        let messages = [];
        // المرور على كل حقل به خطأ (مثل Password, Email)
        for (const field in data.errors) {
            // data.errors[field] عبارة عن مصفوفة من الأخطاء
            if (Array.isArray(data.errors[field])) {
                messages.push(...data.errors[field]);
                
            }
        }
        if (messages.length > 0) {
            // إرجاع كل الرسائل مفصولة بسطر جديد
            return messages.join('<br>');
        }
    }

    // الحالة الثانية: وجود رسالة خطأ مباشرة في 'detail'
    if (data && data.detail) {
        return data.detail;
    }

    // الحالة الثالثة: وجود عنوان للخطأ في 'title'
    if (data && data.title) {
        return `حدث خطأ: ${data.title}`;
    }

    // الحالة الافتراضية إذا لم يتم العثور على أي رسالة واضحة
    return 'فشل في إضافة المستخدم. الرجاء التأكد من صحة البيانات المدخلة.';
}




function initAddUserPage() {
    const container = document.getElementById('main-content');
    if (!container) return;

    const addUserForm = container.querySelector('#addUserForm');
    const messageEl = container.querySelector('#message');
    const cancelBtn = container.querySelector('#cancelBtn');
    const submitButton = container.querySelector('button[type="submit"]');

    if (addUserForm) {
        addUserForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            // --- 1. جلب بيانات المسؤول من Local Storage ---
            // تأكد من أن هذه هي المفاتيح الصحيحة التي تخزن بها البيانات عند تسجيل الدخول
            const adminEmail = localStorage.getItem('sala_admin_email');
            const authToken = localStorage.getItem('salla_access_token');

            if (!adminEmail || !authToken) {
                messageEl.textContent = 'خطأ: بيانات المسؤول غير موجودة. الرجاء تسجيل الدخول مرة أخرى.';
                messageEl.className = 'mt-6 text-center font-bold text-sm text-red-600';
                return;
            }

            // --- 2. جمع البيانات من النموذج ---
            const username = container.querySelector('#username').value;
            const email = container.querySelector('#email').value;
            const password = container.querySelector('#password').value;
            const role = container.querySelector('input[name="role"]:checked').value;

            // --- 3. تحسين تجربة المستخدم ---
            // تعطيل الزر وتغيير النص
            submitButton.disabled = true;
            submitButton.textContent = 'جاري الإضافة...';
            messageEl.textContent = '';

            // --- 4. تجهيز البيانات والـ Headers للإرسال ---
            const payload = {
                DisplayName: username,
                Email: email,
                Password: password,
                Role: role,
                AdminEmail: adminEmail // إضافة إيميل المسؤول
            };

            const headers = {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}` // إضافة التوكن
            };

            try {
                const response = await fetch('https://sala.runasp.net/api/Account/addUser', {
                    method: 'POST',
                    headers: headers,
                    body: JSON.stringify(payload)
                });

                // محاولة قراءة الرد من السيرفر حتى لو كان هناك خطأ
                const data = await response.json();

                if (response.ok) {
                    messageEl.textContent = 'تمت إضافة المستخدم بنجاح! جاري العودة...';
                    messageEl.className = 'mt-6 text-center font-bold text-sm text-green-600';
                    setTimeout(() => {
                        loadContent('./ادارة المستخدمين/systemusers.html', initUserManagementPage);
                    }, 1500);
                } else {
                console.error("Server Error Response:", data);
                    
                    // --- التعديل هنا ---
                    // استخدم الدالة الجديدة لعرض رسالة الخطأ التفصيلية
                    // نستخدم innerHTML لأن الرسالة قد تحتوي على <br>
                    messageEl.innerHTML = formatErrorMessage(data);
                    messageEl.className = 'mt-6 text-center font-bold text-sm text-red-600';
                }
            } catch (error) {
                console.error('API Error:', error);
                messageEl.textContent = 'حدث خطأ في الشبكة. تأكد من اتصالك بالإنترنت.';
                messageEl.className = 'mt-6 text-center font-bold text-sm text-red-600';
            } finally {
                // --- 5. إعادة تفعيل الزر في كل الحالات ---
                submitButton.disabled = false;
                submitButton.textContent = 'إضافة المستخدم';
            }
        });
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            loadContent('./ادارة المستخدمين/systemusers.html', initUserManagementPage);
        });
    }
}