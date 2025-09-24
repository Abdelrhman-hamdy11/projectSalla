function initDelayedOrdersReport() {
    console.log("Starting initDelayedOrdersReport...");
    const reportContainer = document.getElementById('main-content');
    if (!reportContainer) {
        console.error("CRITICAL: Main content container #main-content not found.");
        return;
    }

    const salaToken = localStorage.getItem("salla_access_token");
    if (!salaToken) {
        reportContainer.innerHTML = `<p class="text-center text-red-500 p-10">خطأ: لم يتم العثور على توكن سلة. يرجى تسجيل الدخول مرة أخرى.</p>`;
        return;
    }
    const token = "Bearer " + salaToken;
    
    const ALLOWED_STATUS_NAMES = ["تم التنفيذ", "جاري التوصيل"];
    const ALLOWED_COUNTRIES_IN_SELECT = ["السعودية", "الامارات", "البحرين", "عمان", "قطر"];

    // --- الدوال المساعدة ---
    function toISODate(d) {
        const dt = new Date(d);
        const yyyy = dt.getFullYear();
        const mm = String(dt.getMonth() + 1).padStart(2, "0");
        const dd = String(dt.getDate()).padStart(2, "0");
        return `${yyyy}-${mm}-${dd}`;
    }

    function daysDiff(d1, d2) { return Math.floor((new Date(d1) - new Date(d2)) / (1000 * 60 * 60 * 24)); }
    function norm(s) { return (s || "").toString().trim(); }
    function containsLoose(str, sub) { return norm(str).toLowerCase().includes(norm(sub).toLowerCase()); }

    async function fetchAll(endpoint) {
        let page = 1, all = [], hasMore = true;
        while (hasMore) {
            const url = `${endpoint}?page=${page}&per_page=50`;
            const res = await fetch(url, { headers: { Authorization: token, Accept: "application/json" } });
            if (res.status === 401) throw new Error("Unauthorized");
            const data = await res.json();
            if (data?.data?.length) {
                all = all.concat(data.data);
                page++;
                hasMore = data.pagination && page <= data.pagination.totalPages;
            } else {
                hasMore = false;
            }
        }
        return all;
    }

    function pickMatchingShipmentForOrder(shipments, countryFilter, carrierFilter) {
        if (!shipments?.length) return null;
        let list = shipments.filter(sh => {
            if (carrierFilter !== "all" && !containsLoose(sh.courier_name || "", carrierFilter)) return false;
            const shipCountry = norm(sh.ship_to?.country);
            if (!shipCountry) return false;
            if (countryFilter === "all") return ALLOWED_COUNTRIES_IN_SELECT.includes(shipCountry);
            return norm(shipCountry) === norm(countryFilter);
        });
        if (!list.length) return null;
        list.sort((a, b) => new Date(b.updated_at?.date || b.created_at?.date) - new Date(a.updated_at?.date || a.created_at?.date));
        return list[0];
    }

    // --- ملاحظات ---
    async function fetchNotes(orderNumber){
        try{
            const res = await fetch(`https://sala.runasp.net/api/DelayedOrderNotes/DelayedOrderId?delayedOrderId=${orderNumber}`);
            if(!res.ok) return [];
            return await res.json();
        } catch(e){ 
            console.error("Error fetching notes:", e); 
            return []; 
        }
    }

    async function saveOrUpdateNote(orderNumber, noteValue, createdBy){
        try{
            const payload = { 
                orderNumber: orderNumber.toString(), 
                note: noteValue, 
                createdBy 
            };
            console.log("Sending payload to server:", payload);
            const res = await fetch("https://sala.runasp.net/api/DelayedOrderNotes/AddOrUpdateNote", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if (!res.ok) throw new Error("Error saving note");
            return await res.json();
        } catch(e) {
            console.error("Error saving note:", e);
            alert("حصل خطأ أثناء حفظ الملاحظة");
        }
    }
    
    // --- الدوال الرئيسية ---
    async function generateDelayedReport() {
        const tbody = reportContainer.querySelector("#reportBody");
        tbody.innerHTML = `<tr><td colspan="11" class="text-center p-5">جاري تحميل البيانات...</td></tr>`;

        try {
            const today = reportContainer.querySelector("#delayed-todayDate").value;
            const start = reportContainer.querySelector("#delayed-startDate").value;
            const countryFilter = reportContainer.querySelector("#delayed-countryFilter").value;
            const carrierFilter = reportContainer.querySelector("#delayed-carrierFilter").value;

            const [orders, shipments] = await Promise.all([
                fetchAll("https://api.salla.dev/admin/v2/orders"),
                fetchAll("https://api.salla.dev/admin/v2/shipments")
            ]);

            const shipmentsByOrder = shipments.reduce((acc, sh) => {
                if (sh.order_id) (acc[sh.order_id] = acc[sh.order_id] || []).push(sh);
                return acc;
            }, {});

            let reportRows = [];
            for (const order of orders) {
                const statusName = norm(order.status?.name);
                if (!ALLOWED_STATUS_NAMES.includes(statusName)) continue;

                const orderDate = norm(order.date?.date)?.split(" ")[0];
                if (!orderDate || orderDate < start) continue;

                const matchedShipment = pickMatchingShipmentForOrder(shipmentsByOrder[order.id] || [], countryFilter, carrierFilter);
                if (!matchedShipment) continue;

                const delayForTemTanfeez = parseInt(localStorage.getItem('delay_tem_tanfeez') || 2);
                const delayForJariTawseel = parseInt(localStorage.getItem('delay_jari_tawseel') || 4);
                let delayDays = statusName === "تم التنفيذ" ? daysDiff(today, orderDate) - delayForTemTanfeez : daysDiff(today, orderDate) - delayForJariTawseel;
                
                if (delayDays > 0) {
                    reportRows.push({ order, matchedShipment, delayDays, today });
                }
            }

            if(reportRows.length === 0){
                tbody.innerHTML = `<tr><td colspan="11" class="text-center p-5">لا توجد طلبات متأخرة تطابق معايير البحث.</td></tr>`;
                return;
            }

            tbody.innerHTML = "";
            for (const { order, matchedShipment, delayDays, today } of reportRows) {
                const orderDate = norm(order.date?.date)?.split(" ")[0];
                const updatedAt = norm(order.updated_at?.date)?.split(" ")[0] || orderDate;
                const referenceId = order.reference_id || order.id;

                const notes = await fetchNotes(referenceId);
                const existingNote = notes.length ? notes[0].note : "";

                const tr = document.createElement("tr");
                tr.className = "bg-white border-b dark:bg-gray-800 dark:border-gray-700";
                tr.innerHTML = `
                    <td class="px-4 py-3">${referenceId}</td>
                    <td class="px-4 py-3">${norm(order.status?.name)}</td>
                    <td class="px-4 py-3">${orderDate}</td>
                    <td class="px-4 py-3">${updatedAt}</td>
                    <td class="px-4 py-3 font-bold text-red-500">${delayDays}</td>
                    <td class="px-4 py-3">${updatedAt ? daysDiff(today, updatedAt) : "-"}</td>
                    <td class="px-4 py-3">${norm(matchedShipment.awb_number || "غير متاح")}</td>
                    <td class="px-4 py-3">${norm(matchedShipment.ship_to?.city || "غير متاح")}</td>
                    <td class="px-4 py-3">${norm(matchedShipment.courier_name || "غير متاح")}</td>
                    <td class="px-4 py-3">${norm(matchedShipment.ship_to?.country || "غير متاح")}</td>
                    <td class="px-4 py-3">
                        <div class="flex items-center space-x-1 space-x-reverse">
                            <input type="text" class="w-full p-1 border rounded-md dark:bg-gray-700 dark:border-gray-600" 
                                id="note_${referenceId}" value="${existingNote}" placeholder="ملاحظة..." readonly>
                            <button class="bg-blue-500 text-white px-2 py-1 rounded-md text-xs" id="btn_${referenceId}">
                                ${existingNote ? "تعديل" : "أضف"}
                            </button>
                        </div>
                    </td>`;
                tbody.appendChild(tr);

                const inputEl = document.getElementById(`note_${referenceId}`);
                const btnEl = document.getElementById(`btn_${referenceId}`);

                btnEl.addEventListener("click", async () => {
                    if(btnEl.innerText === "أضف" || btnEl.innerText === "تعديل") {
                        inputEl.removeAttribute("readonly");
                        inputEl.focus();
                        btnEl.innerText = "حفظ";
                    } else if(btnEl.innerText === "حفظ") {
                        const noteValue = inputEl.value;
                        const createdBy = "Admin";
                        const saved = await saveOrUpdateNote(referenceId, noteValue, createdBy);
                        if(saved){
                            inputEl.setAttribute("readonly", true);
                            btnEl.innerText = "تعديل";
                            alert("تم حفظ الملاحظة بنجاح ✅");
                        }
                    }
                });
            }

        } catch (error) {
            console.error("Error generating report:", error);
            const errorMsg = error.message === "Unauthorized" ? "خطأ في المصادقة." : "حدث خطأ أثناء جلب البيانات.";
            tbody.innerHTML = `<tr><td colspan="11" class="text-center p-5 text-red-500">${errorMsg}</td></tr>`;
        }
    }

    // --- downloadCSV & downloadPDF (زي ما هو عندك فوق) ---
    function downloadCSV() {
        const headers = Array.from(
            reportContainer.querySelectorAll("#reportTable thead th")
        ).map((th) => th.innerText.trim());
        
        const rows = Array.from(
            reportContainer.querySelectorAll("#reportBody tr")
        ).map((tr) =>
            Array.from(tr.querySelectorAll("td")).map((td) => {
                const input = td.querySelector("input");
                return input ? input.value.trim() : td.innerText.trim();
            })
        );

        if(rows.length === 0 || (rows.length === 1 && rows[0].length === 1)) {
            alert("لا توجد بيانات لتحميلها.");
            return;
        }

        const esc = (v) => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
        const csv = "\uFEFF" + [headers.map(esc).join(",")]
            .concat(rows.map((r) => r.map(esc).join(",")))
            .join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "تقرير_الطلبات_المتأخرة.csv";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
async function downloadPDF() {
    const reportWrapper = reportContainer.querySelector("#reportWrapper");
    if (!reportWrapper) return alert("لم يتم العثور على عنصر التقرير.");

    const hasRows = reportContainer.querySelectorAll("#reportBody tr").length > 0 &&
                    !reportContainer.querySelector("#reportBody tr td[colspan='6']");
    if (!hasRows) return alert("لا توجد بيانات لتصديرها إلى PDF.");

    try {
        // --- إخفاء عمود النوتس مؤقتًا ---
        const noteCells = reportWrapper.querySelectorAll("td:last-child, th:last-child");
        noteCells.forEach(cell => cell.style.display = "none");

        const canvas = await html2canvas(reportWrapper, {
            scale: 2,
            useCORS: true,
            backgroundColor: document.body.classList.contains('dark-mode') ? '#1f2937' : '#ffffff'
        });

        // --- إظهار العمود مرة تانية ---
        noteCells.forEach(cell => cell.style.display = "");

        const imgData = canvas.toDataURL("image/png");
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: "l", unit: "pt", format: "a4" });

        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        const margin = 20;
        const imgW = pageW - margin * 2;
        const ratio = imgW / canvas.width;
        const imgH = canvas.height * ratio;
        const pageContentH = pageH - margin * 2;

        if (imgH <= pageContentH) {
            doc.addImage(imgData, "PNG", margin, margin, imgW, imgH);
        } else {
            let position = 0;
            while (position < imgH) {
                doc.addImage(imgData, "PNG", margin, margin - position, imgW, imgH);
                position += pageContentH;
                if (position < imgH) doc.addPage();
            }
        }

        doc.save("تقرير_الطلبات_المتأخرة.pdf");

    } catch (err) {
        console.error("PDF generation error:", err);
        alert("حدث خطأ أثناء إنشاء ملف PDF.");
    }
}






    // --- ربط الأحداث ---
    console.log("Setting up event listeners and default values...");

    const generateBtn = reportContainer.querySelector('#delayed-generate-report-btn');
    if (generateBtn) {
        generateBtn.addEventListener('click', generateDelayedReport);
        console.log("Generate report button connected.");
    }

    const csvBtn = reportContainer.querySelector('#delayed-download-csv-btn');
    if(csvBtn) {
        csvBtn.addEventListener('click', downloadCSV);
        console.log("Download CSV button connected.");
    }

    reportContainer.querySelector('#delayed-download-pdf-btn')?.addEventListener('click', downloadPDF);

    const todayInp = reportContainer.querySelector("#delayed-todayDate");
    const startInp = reportContainer.querySelector("#delayed-startDate");
    if (todayInp && startInp) {
        todayInp.value = toISODate(new Date());
        const d = new Date();
        d.setDate(1);
        startInp.value = toISODate(d);
        console.log("Default dates set successfully.");
    }
}
