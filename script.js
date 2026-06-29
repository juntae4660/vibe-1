// 상태 제어 데이터 전역 변수
let currentView = 'month'; 
let currentDisplayMode = 'calendar'; 
let currentDate = new Date(); 
let selectedDateStr = formatDate(new Date()); 

// Todo JSON 로컬 스토리지 데이터 바인딩
let todoData = JSON.parse(localStorage.getItem('pastelTodoData')) || {};

function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function init() {
    initExportDates();
    renderNavLabel();
    renderMainView();
    renderTodoList();
}

function saveToStorage() {
    localStorage.setItem('pastelTodoData', JSON.stringify(todoData));
}

function initExportDates() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    
    const startInput = document.getElementById('exportStart');
    const endInput = document.getElementById('exportEnd');
    if (startInput && endInput && !startInput.value && !endInput.value) {
        startInput.value = formatDate(firstDay);
        endInput.value = formatDate(lastDay);
    }
}

function renderNavLabel() {
    const label = document.getElementById('currentPeriodLabel');
    if (!label) return;

    if (currentView === 'month') {
        label.textContent = `${currentDate.getFullYear()}년 ${String(currentDate.getMonth() + 1).padStart(2, '0')}월`;
    } else {
        const startOfWeek = new Date(currentDate);
        const day = startOfWeek.getDay();
        startOfWeek.setDate(startOfWeek.getDate() - day);
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        label.textContent = `${startOfWeek.getMonth() + 1}월 ${startOfWeek.getDate()}일 ~ ${endOfWeek.getMonth() + 1}월 ${endOfWeek.getDate()}일`;
    }
}

function switchView(view) {
    currentView = view;
    document.getElementById('viewMonthBtn').classList.toggle('active', view === 'month');
    document.getElementById('viewWeekBtn').classList.toggle('active', view === 'week');
    init();
}

function switchMode(mode) {
    currentDisplayMode = mode;
    document.getElementById('modeCalBtn').classList.toggle('active', mode === 'calendar');
    document.getElementById('modeTableBtn').classList.toggle('active', mode === 'table');
    init();
}

function changePeriod(direction) {
    if (currentView === 'month') {
        currentDate.setMonth(currentDate.getMonth() + direction);
    } else {
        currentDate.setDate(currentDate.getDate() + (direction * 7));
    }
    init();
}

function renderMainView() {
    const container = document.getElementById('calendarContainer');
    if (!container) return;
    container.innerHTML = '';

    if (currentDisplayMode === 'calendar') {
        if (currentView === 'month') {
            renderCalendarMonth(container);
        } else {
            renderCalendarWeek(container);
        }
    } else {
        renderTableMode(container);
    }
}

function renderCalendarMonth(container) {
    const monthGrid = document.createElement('div');
    monthGrid.className = 'month-grid';

    const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    weekdays.forEach(w => {
        const div = document.createElement('div');
        div.className = 'weekday';
        div.textContent = w;
        monthGrid.appendChild(div);
    });

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    const prevLastDate = new Date(year, month, 0).getDate();

    for (let i = firstDayIndex - 1; i >= 0; i--) {
        const dateObj = new Date(year, month - 1, prevLastDate - i);
        monthGrid.appendChild(createDayCell(dateObj, true));
    }
    for (let i = 1; i <= lastDate; i++) {
        const dateObj = new Date(year, month, i);
        monthGrid.appendChild(createDayCell(dateObj, false));
    }
    const totalCells = firstDayIndex + lastDate;
    const nextCells = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let i = 1; i <= nextCells; i++) {
        const dateObj = new Date(year, month + 1, i);
        monthGrid.appendChild(createDayCell(dateObj, true));
    }
    container.appendChild(monthGrid);
}

function renderCalendarWeek(container) {
    const weekList = document.createElement('div');
    weekList.className = 'week-list';

    const startOfWeek = new Date(currentDate);
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());

    const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    for (let i = 0; i < 7; i++) {
        const dateObj = new Date(startOfWeek);
        dateObj.setDate(startOfWeek.getDate() + i);
        const dateStr = formatDate(dateObj);

        const dayRow = document.createElement('div');
        dayRow.className = `week-row ${dateStr === selectedDateStr ? 'active' : ''}`;
        dayRow.onclick = () => selectDate(dateStr);

        const dateLabel = document.createElement('div');
        dateLabel.className = 'week-date';
        dateLabel.textContent = `${dateObj.getDate()}일 (${weekdays[i]})`;
        if(i === 0) dateLabel.style.color = '#e63946';
        if(i === 6) dateLabel.style.color = '#457b9d';

        const preview = document.createElement('div');
        preview.className = 'week-todo-preview';
        const todos = todoData[dateStr] || [];
        if(todos.length > 0) {
            const uncompletedCount = todos.filter(t => !t.completed).length;
            preview.textContent = uncompletedCount > 0 ? `할 일 ${uncompletedCount}개 남음` : '✨ 모든 할 일 완료!';
        } else {
            preview.textContent = '등록된 할 일이 없습니다.';
        }

        dayRow.appendChild(dateLabel);
        dayRow.appendChild(preview);
        weekList.appendChild(dayRow);
    }
    container.appendChild(weekList);
}

function createDayCell(dateObj, isOtherMonth) {
    const dateStr = formatDate(dateObj);
    const cell = document.createElement('div');
    cell.className = 'day-cell';
    if (isOtherMonth) cell.classList.add('other-month');
    if (dateStr === selectedDateStr) cell.classList.add('active');
    cell.onclick = () => selectDate(dateStr);

    const numDiv = document.createElement('div');
    numDiv.className = 'day-num';
    numDiv.textContent = dateObj.getDate();
    if(dateObj.getDay() === 0) numDiv.style.color = '#e63946';
    if(dateObj.getDay() === 6) numDiv.style.color = '#457b9d';
    cell.appendChild(numDiv);

    const dotContainer = document.createElement('div');
    dotContainer.className = 'todo-dot-container';
    if (todoData[dateStr] && todoData[dateStr].length > 0) {
        todoData[dateStr].forEach(todo => {
            const dot = document.createElement('div');
            dot.className = `todo-dot ${todo.completed ? 'completed' : ''}`;
            dotContainer.appendChild(dot);
        });
    }
    cell.appendChild(dotContainer);
    return cell;
}

function renderTableMode(container) {
    const table = document.createElement('table');
    table.className = 'table-view-container';
    
    table.innerHTML = `
        <thead>
            <tr>
                <th style="width: 30%">날짜</th>
                <th style="width: 45%">오늘의 요약</th>
                <th style="width: 25%">상태</th>
            </tr>
        </thead>
        <tbody></tbody>
    `;
    const tbody = table.querySelector('tbody');
    let targetDates = [];

    if (currentView === 'month') {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const lastDate = new Date(year, month + 1, 0).getDate();
        for (let i = 1; i <= lastDate; i++) {
            targetDates.push(new Date(year, month, i));
        }
    } else {
        const startOfWeek = new Date(currentDate);
        startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
        for (let i = 0; i < 7; i++) {
            const d = new Date(startOfWeek);
            d.setDate(startOfWeek.getDate() + i);
            targetDates.push(d);
        }
    }

    targetDates.forEach(date => {
        const dateStr = formatDate(date);
        const tr = document.createElement('tr');
        tr.className = `clickable-row ${dateStr === selectedDateStr ? 'active-row' : ''}`;
        tr.onclick = () => selectDate(dateStr);

        const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
        const dateDisplay = `${date.getMonth() + 1}/${date.getDate()} (${dayNames[date.getDay()]})`;

        const todos = todoData[dateStr] || [];
        let summaryText = '등록된 일정 없음';
        let statusBadge = '<span class="badge none">Empty</span>';

        if (todos.length > 0) {
            const total = todos.length;
            const completed = todos.filter(t => t.completed).length;
            const remain = total - completed;

            summaryText = todos[0].text + (total > 1 ? ` 외 ${total - 1}건` : '');
            if (remain === 0) {
                statusBadge = `<span class="badge done">완료(전체)</span>`;
            } else {
                statusBadge = `<span class="badge remain">진행중 (${completed}/${total})</span>`;
            }
        }

        tr.innerHTML = `
            <td>${dateDisplay}</td>
            <td style="color: var(--text-color);">${summaryText}</td>
            <td>${statusBadge}</td>
        `;
        tbody.appendChild(tr);
    });

    container.appendChild(table);
}

function selectDate(dateStr) {
    selectedDateStr = dateStr;
    const [y, m, d] = dateStr.split('-');
    const titleElem = document.getElementById('selectedDateTitle');
    if (titleElem) {
        titleElem.innerHTML = `<i class="fa-regular fa-star"></i> ${parseInt(y)}년 ${parseInt(m)}월 ${parseInt(d)}일의 할 일`;
    }
    renderMainView();
    renderTodoList();
}

function renderTodoList() {
    const listContainer = document.getElementById('todoList');
    if (!listContainer) return;
    listContainer.innerHTML = '';
    const todos = todoData[selectedDateStr] || [];

    if (todos.length === 0) {
        listContainer.innerHTML = '<div class="empty-message">오늘의 할 일을 등록해보세요! 🎨</div>';
        return;
    }

    todos.forEach(todo => {
        const li = document.createElement('li');
        li.className = `todo-item ${todo.completed ? 'completed' : ''}`;

        const content = document.createElement('div');
        content.className = 'todo-content';
        content.onclick = () => toggleTodo(todo.id);

        const icon = document.createElement('i');
        icon.className = todo.completed ? 'fa-solid fa-circle-check todo-checkbox' : 'fa-regular fa-circle todo-checkbox';

        const text = document.createElement('span');
        text.className = 'todo-text';
        text.textContent = todo.text;

        const delBtn = document.createElement('button');
        delBtn.className = 'delete-btn';
        delBtn.innerHTML = '<i class="fa-regular fa-trash-can"></i>';
        delBtn.onclick = (e) => {
            e.stopPropagation();
            deleteTodo(todo.id);
        };

        content.appendChild(icon);
        content.appendChild(text);
        li.appendChild(content);
        li.appendChild(delBtn);
        listContainer.appendChild(li);
    });
}

function addTodo(event) {
    event.preventDefault();
    const input = document.getElementById('todoInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    if (!todoData[selectedDateStr]) {
        todoData[selectedDateStr] = [];
    }

    todoData[selectedDateStr].push({
        id: Date.now() + Math.random(),
        text: text,
        completed: false
    });

    input.value = '';
    saveToStorage();
    renderMainView();
    renderTodoList();
}

function toggleTodo(id) {
    const todos = todoData[selectedDateStr] || [];
    const todo = todos.find(t => t.id === id);
    if (todo) {
        todo.completed = !todo.completed;
        saveToStorage();
        renderMainView();
        renderTodoList();
    }
}

function deleteTodo(id) {
    if (!todoData[selectedDateStr]) return;
    todoData[selectedDateStr] = todoData[selectedDateStr].filter(t => t.id !== id);
    if(todoData[selectedDateStr].length === 0) delete todoData[selectedDateStr];

    saveToStorage();
    renderMainView();
    renderTodoList();
}

function exportToExcel() {
    const startStr = document.getElementById('exportStart').value;
    const endStr = document.getElementById('exportEnd').value;
    
    if (!startStr || !endStr) {
        alert('시작일과 종료일을 정확히 지정해 주세요.');
        return;
    }

    const startDate = new Date(startStr);
    const endDate = new Date(endStr);
    const excelRows = [];
    const sortedDates = Object.keys(todoData).sort();
    
    sortedDates.forEach(dateStr => {
        const targetDate = new Date(dateStr);
        if (targetDate >= startDate && targetDate <= endDate) {
            todoData[dateStr].forEach(todo => {
                excelRows.push({
                    '날짜': dateStr,
                    '할 일 내역': todo.text,
                    '완료 여부': todo.completed ? '완료' : '미완료'
                });
            });
        }
    });

    if(excelRows.length === 0) {
        alert('해당 기간에 등록된 할 일(Todo) 데이터가 존재하지 않습니다.');
        return;
    }

    const worksheet = XLSX.utils.json_to_sheet(excelRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Todo List");
    worksheet['!cols'] = [{ wch: 15 }, { wch: 40 }, { wch: 12 }];
    XLSX.writeFile(workbook, `Pastel_Todo_List_${startStr}_~_${endStr}.xlsx`);
}

function importFromExcel(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const rows = XLSX.utils.sheet_to_json(worksheet);
            
            if(rows.length === 0) {
                alert('업로드한 파일에서 유효한 투두 데이터를 찾을 수 없습니다.');
                return;
            }

            if (!confirm('엑셀 내용으로 투두 데이터를 새로 고치시겠습니까? (기존 데이터와 병합/갱신됩니다)')) {
                event.target.value = '';
                return;
            }

            let successCount = 0;
            rows.forEach(row => {
                const rawDate = row['날짜'];
                const todoText = row['할 일 내역'];
                const compStatus = row['완료 여부'] === '완료';

                if (rawDate && todoText) {
                    let targetKey = String(rawDate).trim();
                    if (!isNaN(targetKey) && targetKey.length === 5) {
                        const parsedExcelDate = new Date(Date.UTC(1899, 11, 30) + targetKey * 24 * 60 * 60 * 1000);
                        targetKey = formatDate(parsedExcelDate);
                    }

                    if(/^\d{4}-\d{2}-\d{2}$/.test(targetKey)) {
                        if (!todoData[targetKey]) {
                            todoData[targetKey] = [];
                        }
                        const isDuplicate = todoData[targetKey].some(t => t.text === String(todoText).trim());
                        if (!isDuplicate) {
                            todoData[targetKey].push({
                                id: Date.now() + Math.random(),
                                text: String(todoText).trim(),
                                completed: compStatus
                            });
                            successCount++;
                        }
                    }
                }
            });

            alert(`${successCount}개의 할 일 데이터가 성공적으로 갱신 적용되었습니다.`);
            saveToStorage();
            init();
        } catch (err) {
            console.error(err);
            alert('엑셀 파일을 읽는 도중 오류가 발생했습니다.');
        }
        event.target.value = '';
    };
    reader.readAsArrayBuffer(file);
}

// 초기 로드 바인딩
document.addEventListener("DOMContentLoaded", function() {
    init();
});