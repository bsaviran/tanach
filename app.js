// ===== תנ"ך — לוגיקה =====
//
// tanach.json (נבנה ע"י scripts/build.py מתוך ספריא):
//   parts: ["תורה", "נביאים", "כתובים"]
//   books: [{k, name, part, group?, ch:[[פסוק, ...], ...]}]   group = כותרת שמוצגת מעל הספר
//   parashot: [{k, name, b, a:[[פרק, פסוק] × 7]}]   a = תחילת כל עליה
//   בתוך פסוק: \n = פרשה פתוחה, .k = כתיב, .q = קרי

const seferSelect = document.getElementById('seferSelect');
const perekSelect = document.getElementById('perekSelect');
const perekTitle = document.getElementById('perekTitle');
const perekBody = document.getElementById('perekBody');
const loader = document.getElementById('loader');
const chapterContent = document.getElementById('chapterContent');
const emptyState = document.getElementById('emptyState');
const chapterCounter = document.getElementById('chapterCounter');
const chapterSubtitle = document.getElementById('chapterSubtitle');

let TANACH = null;
let CHAPTERS = [];         // רשימה שטוחה של כל הפרקים: [{key, b, n}] — b = אינדקס ספר, n = מספר פרק
let current = -1;          // אינדקס הפרק הפתוח ב-CHAPTERS
let currentParasha = -1;   // אינדקס הפרשה הפתוחה. פתוח תמיד פרק או פרשה, לא שניהם
let torahView = 'perek';   // תצוגת התורה: 'perek' — לפי פרקים, 'parasha' — לפי פרשות
let viewPart = 0;          // החלק המוצג: תורה / נביאים / כתובים

// =====================
// גימטריה
// =====================
function toGematria(num) {
    const letters = {1:'א',2:'ב',3:'ג',4:'ד',5:'ה',6:'ו',7:'ז',8:'ח',9:'ט',10:'י',20:'כ',30:'ל',40:'מ',50:'נ',60:'ס',70:'ע',80:'פ',90:'צ',100:'ק'};
    if (num <= 10) return letters[num];
    if (num < 100) {
        const tens = Math.floor(num / 10) * 10, units = num % 10;
        return (letters[tens] + (units ? letters[units] : '')).replace('יה', 'טו').replace('יו', 'טז');
    }
    return letters[100] + (num > 100 ? toGematria(num - 100) : '');
}

const chapterName = i => `${TANACH.books[CHAPTERS[i].b].name} ${toGematria(CHAPTERS[i].n)}`;

// =====================
// שמירה בדפדפן
// =====================
const readKey = 'tanach_read';
const parashaReadKey = 'tanach_parasha_read';   // סימוני הפרשות נפרדים מסימוני הפרקים
const lastKey = 'tanach_last';     // הפרק או הפרשה (parasha:noach) שנפתחו אחרונים — לכפתור "המשך קריאה"
function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function save(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
function getRead(key = readKey) {
    try { return new Set(JSON.parse(load(key) || '[]')); }
    catch (e) { return new Set(); }
}

function countRead(set, from, to) {
    let n = 0;
    for (let i = from; i < to; i++) if (set.has(CHAPTERS[i].key)) n++;
    return n;
}

const byParasha = () => viewPart === 0 && torahView === 'parasha';

function showProgress(set) {
    if (byParasha()) {
        const done = getRead(parashaReadKey), total = TANACH.parashot.length;
        const n = TANACH.parashot.filter(p => done.has(p.k)).length;
        document.getElementById('generalProgress').innerHTML = n === total
            ? '<strong>סיימת את כל פרשות התורה!</strong>'
            : n > 0 ? `נקראו <strong>${n}</strong> מתוך ${total} פרשות`
            : `${total} פרשות · בחר פרשה כדי להתחיל`;
        document.getElementById('generalProgressFill').style.width = (n / total * 100) + '%';
        return;
    }
    const n = countRead(set, 0, CHAPTERS.length);
    document.getElementById('generalProgress').innerHTML = n === CHAPTERS.length
        ? '<strong>סיימת את כל התנ״ך!</strong>'
        : n > 0 ? `נקראו <strong>${n}</strong> מתוך ${CHAPTERS.length} פרקים`
        : `${CHAPTERS.length} פרקים · בחר פרק כדי להתחיל`;
    document.getElementById('generalProgressFill').style.width = (n / CHAPTERS.length * 100) + '%';
}

// =====================
// רשימת הספרים: חלק → ספרים → פרקים
// =====================
function buildGeneral() {
    const set = getRead();
    const tabs = document.getElementById('partTabs');
    const wrap = document.getElementById('generalBooks');
    tabs.innerHTML = '';
    wrap.innerHTML = '';
    TANACH.parts.forEach((name, p) => {
        const own = CHAPTERS.filter(c => TANACH.books[c.b].part === p);
        const n = own.filter(c => set.has(c.key)).length;
        const btn = document.createElement('button');
        btn.className = 'part-tab' + (p === viewPart ? ' active' : '') + (n === own.length ? ' complete' : '');
        btn.innerHTML = `${name}<small>${n === own.length ? '✓ הושלם' : n ? `${n}/${own.length}` : `${own.length} פרקים`}</small>`;
        btn.onclick = () => { setPart(p); buildGeneral(); };
        tabs.appendChild(btn);
    });
    document.getElementById('torahToggle').hidden = viewPart !== 0;
    document.getElementById('btnByPerek').classList.toggle('active', torahView === 'perek');
    document.getElementById('btnByParasha').classList.toggle('active', torahView === 'parasha');
    if (byParasha()) {
        buildParashot(wrap);
        showProgress(set);
        return;
    }
    TANACH.books.forEach((book, b) => {
        if (book.part !== viewPart) return;
        if (book.group) {
            const head = document.createElement('div');
            head.className = 'sefer-group';
            head.textContent = `✦ ${book.group} ✦`;
            wrap.appendChild(head);
        }
        const total = book.ch.length, n = countRead(set, book.from, book.from + total);
        const box = document.createElement('div');
        box.className = 'sefer';
        box.innerHTML = `<div class="sefer-head"><span class="sefer-name">${book.name}</span>
            <span class="sefer-count${n === total ? ' complete' : ''}">${n === total ? '✓ הושלם' : n ? `${n}/${total}` : total === 1 ? 'פרק אחד' : `${total} פרקים`}</span></div>`;
        const grid = document.createElement('div');
        grid.className = 'general-grid';
        for (let i = book.from; i < book.from + total; i++) {
            const read = set.has(CHAPTERS[i].key);
            const btn = document.createElement('button');
            btn.className = 'general-chapter-btn' + (read ? ' done' : '') + (i === current ? ' reading' : '');
            btn.textContent = toGematria(CHAPTERS[i].n);
            btn.title = `${chapterName(i)}${read ? ' (נקרא)' : ''}`;
            btn.onclick = () => openChapter(i);
            grid.appendChild(btn);
        }
        box.appendChild(grid);
        wrap.appendChild(box);
    });
    showProgress(set);
}

// רשימת הפרשות, לפי חומשים
function buildParashot(wrap) {
    const done = getRead(parashaReadKey);
    TANACH.books.forEach((book, b) => {
        const own = TANACH.parashot.map((p, i) => ({ p, i })).filter(x => x.p.b === b);
        if (!own.length) return;
        const n = own.filter(x => done.has(x.p.k)).length;
        const box = document.createElement('div');
        box.className = 'sefer';
        box.innerHTML = `<div class="sefer-head"><span class="sefer-name">${book.name}</span>
            <span class="sefer-count${n === own.length ? ' complete' : ''}">${n === own.length ? '✓ הושלם' : n ? `${n}/${own.length}` : `${own.length} פרשות`}</span></div>`;
        const grid = document.createElement('div');
        grid.className = 'parasha-grid';
        own.forEach(({ p, i }) => {
            const btn = document.createElement('button');
            btn.className = 'general-chapter-btn' + (done.has(p.k) ? ' done' : '') + (i === currentParasha ? ' reading' : '');
            btn.textContent = p.name;
            btn.onclick = () => openParasha(i);
            grid.appendChild(btn);
        });
        box.appendChild(grid);
        wrap.appendChild(box);
    });
}

function saveTorahView(view) {
    torahView = view;
    save('tanach_torah_view', view);
}
function setTorahView(view) {
    saveTorahView(view);
    buildGeneral();
}

function setPart(p) {
    viewPart = p;
    save('tanach_part', String(p));
}

// =====================
// תצוגת פרק
// =====================
// "ירושלִַם": לל' שתי תנועות, והגופן מצייר את החיריק על הקמץ. החיריק מוצג על רווח צר בין הל' למ"ם
const fixYerushalayim = v => v.replace(/(ל[\u05B7\u05B8][\u0591-\u05AF\u05BD]*)\u034F?([\u05B0\u05B4])([\u0591-\u05AF\u05BD]*)([םמ])/g,
    '<span class="lm">$1$3<span class="hiriq">\u00A0$2</span>$4</span>');

// רווח פרשה פתוחה באמצע פסוק — ירידת שורה; בסופו — רווח גדול לפני הפסוק הבא
function verseHtml(v, j, perek) {
    return `<p${v.endsWith('\n') ? ' class="petucha"' : ''}><span class="verse-num">${perek ? `פרק ${toGematria(perek)}, ` : ''}${toGematria(j + 1)}</span>${fixYerushalayim(v.trimEnd()).replace(/\n/g, '<br>')}</p>`;
}

function openChapter(i) {
    if (!CHAPTERS[i]) return;
    current = i;
    currentParasha = -1;
    const { key, b, n } = CHAPTERS[i], book = TANACH.books[b];
    setPart(book.part);
    if (book.part === 0) saveTorahView('perek');
    save(lastKey, key);
    perekTitle.textContent = `${book.name} פרק ${toGematria(n)}`;
    chapterSubtitle.textContent = TANACH.parts[book.part];
    perekBody.innerHTML = book.ch[n - 1].map((v, j) => {
        const p = TANACH.parashot.find(p => p.b === b && p.a[0][0] === n && p.a[0][1] === j + 1);
        return (p ? `<div class="text-heading">פרשת ${p.name}</div>` : '') + verseHtml(v, j);
    }).join('');
    chapterCounter.textContent = `${n} / ${book.ch.length}`;
    document.getElementById('btnPrev').disabled = i === 0;
    document.getElementById('btnNext').disabled = i === CHAPTERS.length - 1;
    seferSelect.value = b;
    fillPerekSelect(b, i);
    revealCard();
}

function revealCard() {
    emptyState.style.display = 'none';
    chapterContent.style.display = 'block';
    chapterContent.classList.remove('animate-in');
    void chapterContent.offsetWidth;
    chapterContent.classList.add('animate-in');
    refresh();
    document.getElementById('chapterCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// פרשה שלמה ברצף, עם כותרת לכל עליה וציון המעבר בין פרקים
const ALIYOT = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי'];
function openParasha(i) {
    const p = TANACH.parashot[i];
    if (!p) return;
    currentParasha = i;
    current = -1;
    setPart(0);
    saveTorahView('parasha');
    save(lastKey, 'parasha:' + p.k);
    const book = TANACH.books[p.b], next = TANACH.parashot[i + 1];
    const end = next && next.b === p.b ? next.a[0] : [book.ch.length + 1, 1];   // הפסוק שאחרי סוף הפרשה
    let [c, v] = p.a[0], out = '', first = true;
    while (c < end[0] || (c === end[0] && v < end[1])) {
        const aliyah = p.a.findIndex(a => a[0] === c && a[1] === v);
        if (aliyah >= 0) out += `<div class="text-heading">${ALIYOT[aliyah]}</div>`;
        out += verseHtml(book.ch[c - 1][v - 1], v - 1, first || v === 1 ? c : 0);
        first = false;
        if (v < book.ch[c - 1].length) v++;
        else { c++; v = 1; }
    }
    perekTitle.textContent = `פרשת ${p.name}`;
    chapterSubtitle.textContent = `ספר ${book.name}`;
    perekBody.innerHTML = out;
    chapterCounter.textContent = `${i + 1} / ${TANACH.parashot.length}`;
    document.getElementById('btnPrev').disabled = i === 0;
    document.getElementById('btnNext').disabled = i === TANACH.parashot.length - 1;
    seferSelect.value = p.b;
    fillPerekSelect(p.b);
    revealCard();
}

function navigate(dir) {
    if (currentParasha >= 0) openParasha(currentParasha + dir);
    else openChapter(current + dir);
}

// המקום האחרון שנקרא: {name, open} או null
function lastPlace() {
    const key = load(lastKey) || '';
    const p = TANACH.parashot.findIndex(x => 'parasha:' + x.k === key);
    if (p >= 0) return { name: `פרשת ${TANACH.parashot[p].name}`, open: () => openParasha(p) };
    const i = CHAPTERS.findIndex(c => c.key === key);
    return i >= 0 ? { name: chapterName(i), open: () => openChapter(i) } : null;
}
function resumeReading() { lastPlace()?.open(); }

function refresh() {
    buildGeneral();
    updateMarkReadBtn();
    // "המשך קריאה" מוצג רק כשיש לאן לחזור ועדיין לא נפתח פרק
    const last = lastPlace(), btn = document.getElementById('btnResume');
    btn.hidden = current >= 0 || currentParasha >= 0 || !last;
    if (last) btn.title = last.name;
}

// =====================
// סימון "קראתי"
// =====================
// מה פתוח עכשיו, ובאיזו רשימת סימונים הוא נשמר
function openItem() {
    if (currentParasha >= 0) return { store: parashaReadKey, key: TANACH.parashot[currentParasha].k };
    return current >= 0 ? { store: readKey, key: CHAPTERS[current].key } : null;
}

function updateMarkReadBtn() {
    const open = openItem();
    if (!open) return;
    const read = getRead(open.store).has(open.key);
    document.getElementById('btnMarkRead').className = 'btn-mark-read' + (read ? ' done' : '');
    document.getElementById('markReadIcon').textContent = read ? '✓' : '☐';
    document.getElementById('markReadText').textContent = read ? 'נקרא · לחץ לביטול' : 'קראתי';
}

function toggleRead() {
    const open = openItem();
    if (!open) return;
    const set = getRead(open.store), k = open.key;
    set.has(k) ? set.delete(k) : set.add(k);
    save(open.store, JSON.stringify([...set]));
    refresh();
}

function clearGeneralReads() {
    const parasha = byParasha();     // מוחקים רק את הסימונים של התצוגה הפתוחה
    if (!confirm(parasha ? 'למחוק את כל סימוני הפרשות?' : 'למחוק את כל סימוני הפרקים בכל התנ״ך?')) return;
    try { localStorage.removeItem(parasha ? parashaReadKey : readKey); } catch (e) {}
    refresh();
}

// =====================
// מצב בהיר / כהה
// =====================
function applyTheme(theme) {
    const light = theme === 'light';
    if (light) document.documentElement.dataset.theme = 'light';
    else delete document.documentElement.dataset.theme;
    document.querySelector('meta[name="theme-color"]').content = light ? '#f9fafb' : '#0a1628';
    const btn = document.getElementById('btnTheme');
    btn.textContent = light ? '🌙' : '☀️';
    btn.title = light ? 'מעבר למצב כהה' : 'מעבר למצב בהיר';
}
function toggleTheme() {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    try { localStorage.setItem('tanach_theme', next); } catch (e) {}
}
applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

// =====================
// גודל טקסט
// =====================
const TEXT_SCALES = [0.85, 1, 1.15, 1.3, 1.5, 1.75];
let textScaleIndex = 1;
try {
    const stored = parseInt(localStorage.getItem('tanach_text_scale'), 10);
    if (TEXT_SCALES[stored]) textScaleIndex = stored;
} catch (e) {}

function applyTextScale() {
    document.documentElement.style.setProperty('--text-scale', TEXT_SCALES[textScaleIndex]);
    document.getElementById('btnTextSmaller').disabled = textScaleIndex === 0;
    document.getElementById('btnTextBigger').disabled = textScaleIndex === TEXT_SCALES.length - 1;
}
function changeTextScale(dir) {
    const next = textScaleIndex + dir;
    if (!TEXT_SCALES[next]) return;
    textScaleIndex = next;
    try { localStorage.setItem('tanach_text_scale', String(textScaleIndex)); } catch (e) {}
    applyTextScale();
}
applyTextScale();

// =====================
// ניווט ושיתוף
// =====================
function goHome() {
    window.scrollTo(0, 0);
    window.location.href = window.location.pathname;
}
document.querySelector('.logo').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goHome(); }
});

// נשלח רק הקישור: כשפתוחים פרק או פרשה — ישר אליהם, אחרת — לעמוד הראשי
function shareToWhatsapp() {
    const base = window.location.origin + window.location.pathname;
    const link = currentParasha >= 0 ? `${base}?parasha=${TANACH.parashot[currentParasha].k}`
        : current >= 0 ? `${base}?perek=${CHAPTERS[current].key}` : base;
    window.open(`https://wa.me/?text=${encodeURIComponent(link)}`, '_blank');
}

// =====================
// טעינה
// =====================
function populateSeferSelect() {
    seferSelect.appendChild(new Option('בחר ספר', '', true, true)).disabled = true;
    TANACH.parts.forEach((name, p) => {
        const group = document.createElement('optgroup');
        group.label = name;
        TANACH.books.forEach((book, b) => {
            if (book.part === p) group.appendChild(new Option(book.name, b));
        });
        seferSelect.appendChild(group);
    });
    perekSelect.appendChild(new Option('בחר פרק', ''));
    perekSelect.disabled = true;
}

function fillPerekSelect(b, selected) {
    const { from, ch } = TANACH.books[b];
    perekSelect.innerHTML = '';
    perekSelect.disabled = false;
    perekSelect.appendChild(new Option('בחר פרק', '', true, true)).disabled = true;
    ch.forEach((_, j) => perekSelect.appendChild(new Option(`פרק ${toGematria(j + 1)}`, from + j)));
    if (selected !== undefined) perekSelect.value = selected;
}

loader.style.display = 'block';
fetch('tanach.json?v=2')
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(data => {
        TANACH = data;
        data.books.forEach((book, b) => {
            book.from = CHAPTERS.length;     // אינדקס הפרק הראשון של הספר
            book.ch.forEach((_, j) => CHAPTERS.push({ key: `${book.k}_${j + 1}`, b, n: j + 1 }));
        });
        const p = parseInt(load('tanach_part'), 10);
        if (data.parts[p]) viewPart = p;
        if (load('tanach_torah_view') === 'parasha') torahView = 'parasha';
        populateSeferSelect();
        refresh();
        loader.style.display = 'none';

        // פתיחה מקישור: ?perek=genesis_1 או ?parasha=noach
        const params = new URLSearchParams(window.location.search);
        const i = CHAPTERS.findIndex(c => c.key === params.get('perek'));
        const parasha = data.parashot.findIndex(x => x.k === params.get('parasha'));
        if (i >= 0) openChapter(i);
        else if (parasha >= 0) openParasha(parasha);
    })
    .catch(() => {
        loader.style.display = 'none';
        emptyState.querySelector('.empty-text').textContent = 'שגיאה בטעינת התנ״ך. נסה שנית.';
    });
