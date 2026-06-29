// 수업 필기 데이터 전역 관리 상태 변수
let notesArray = JSON.parse(localStorage.getItem('pastelNotesData')) || [];
let selectedNoteId = null;

// 노트 목록 사이드바 그리기 렌더러
function renderNoteList() {
    const listContainer = document.getElementById('noteListContainer');
    if (!listContainer) return;
    listContainer.innerHTML = '';

    if (notesArray.length === 0) {
        listContainer.innerHTML = '<div class="empty-message" style="margin-top:1rem;">노트가 없습니다. ✏️</div>';
        clearEditor();
        return;
    }

    notesArray.forEach(note => {
        const li = document.createElement('li');
        li.className = `note-list-item ${note.id === selectedNoteId ? 'active' : ''}`;
        li.onclick = () => selectNote(note.id);

        const infoDiv = document.createElement('div');
        infoDiv.className = 'note-item-info';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'note-item-title';
        titleSpan.textContent = note.title || '제목 없는 필기노트';

        const dateSpan = document.createElement('span');
        dateSpan.className = 'note-item-date';
        dateSpan.textContent = note.updatedAt;

        infoDiv.appendChild(titleSpan);
        infoDiv.appendChild(dateSpan);
        li.appendChild(infoDiv);
        listContainer.appendChild(li);
    });
}

// 특정 노트를 선택하여 에디터 영역에 로드
function selectNote(id) {
    selectedNoteId = id;
    const note = notesArray.find(n => n.id === id);
    if (note) {
        document.getElementById('noteTitleInput').value = note.title;
        document.getElementById('noteBodyInput').value = note.body;
        
        // 목록 액티브 클래스 동기화 갱신을 위해 재출력
        const items = document.querySelectorAll('.note-list-item');
        items.forEach(item => item.classList.remove('active'));
        renderNoteList();
    }
}

// 완전히 비어있는 새 필기노트 상태 임시 빌드
function createNewNote() {
    const now = new Date();
    const dateString = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    
    const newNote = {
        id: Date.now(),
        title: '',
        body: '',
        updatedAt: dateString
    };

    notesArray.unshift(newNote); // 최상단에 배치
    selectedNoteId = newNote.id;
    
    localStorage.setItem('pastelNotesData', JSON.stringify(notesArray));
    renderNoteList();
    selectNote(newNote.id);
    document.getElementById('noteTitleInput').focus();
}

// 입력 폼에 담긴 데이터 로컬 스토리지 보관 및 목록 갱신
function saveNoteData() {
    if (selectedNoteId === null) {
        alert('작성 중인 노트가 없습니다. 새 노트를 먼저 생성하세요.');
        return;
    }

    const titleValue = document.getElementById('noteTitleInput').value.trim();
    const bodyValue = document.getElementById('noteBodyInput').value;
    
    const noteIndex = notesArray.findIndex(n => n.id === selectedNoteId);
    if (noteIndex !== -1) {
        const now = new Date();
        notesArray[noteIndex].title = titleValue || '제목 없는 필기노트';
        notesArray[noteIndex].body = bodyValue;
        notesArray[noteIndex].updatedAt = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
        
        localStorage.setItem('pastelNotesData', JSON.stringify(notesArray));
        alert('필기노트가 안전하게 저장되었습니다! 📝');
        renderNoteList();
    }
}

// 현재 액티브 바인딩된 노트 항목 삭제
function deleteCurrentNote() {
    if (selectedNoteId === null) return;
    
    if (confirm('현재 보고 있는 필기 노트를 삭제하시겠습니까?')) {
        notesArray = notesArray.filter(n => n.id !== selectedNoteId);
        selectedNoteId = notesArray.length > 0 ? notesArray[0].id : null;
        
        localStorage.setItem('pastelNotesData', JSON.stringify(notesArray));
        renderNoteList();
        if(selectedNoteId !== null) {
            selectNote(selectedNoteId);
        } else {
            clearEditor();
        }
    }
}

// 에디터 입력 창 초기화 클리어 헬퍼
function clearEditor() {
    document.getElementById('noteTitleInput').value = '';
    document.getElementById('noteBodyInput').value = '';
}

// 로딩 최초 진입 지점 초기화
document.addEventListener("DOMContentLoaded", function() {
    if (notesArray.length > 0) {
        selectedNoteId = notesArray[0].id;
    }
});