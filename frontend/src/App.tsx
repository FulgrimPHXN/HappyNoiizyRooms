import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ArrowDownUp, ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, ChevronRight, CircleHelp, Compass, Copy, Crown, Dice5, Dices, DoorOpen, ExternalLink, Grid2X2, LayoutList, LogIn, LogOut, Menu, Plus, Search, Settings2, Shield, Sparkles, Star, Swords, Trash2, Users, WandSparkles, X } from 'lucide-react';
import { api, ApiError, defaultAppearance, loadSession, parseInvite, readStored, setSession, store } from './api';
import type { Appearance, Room, Session } from './api';
import { DEMO_USER, demoAppearance, demoRooms } from './data';

type Modal = 'login' | 'register' | 'create' | 'join' | 'edit' | 'delete' | 'help' | 'dice' | null;
type Filter = 'all' | 'gm' | 'player' | 'favorite';
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Что-то пошло не так. Попробуйте ещё раз.';
const covers = { mountains: 'Туманные горы', forest: 'Древний лес', castle: 'Старая башня' };

function ModalBox({ title, subtitle, close, children }: { title: string; subtitle?: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current!; const previous = document.activeElement as HTMLElement; dialog.showModal(); return () => { dialog.close(); previous?.focus(); }; }, []);
  return <dialog ref={ref} className="modal" onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="modal-heading"><div><span className="eyebrow">СЛЕДУЮЩАЯ ГЛАВА</span><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button className="icon-button" aria-label="Закрыть" onClick={close}><X size={21} /></button></div>
    {children}
  </dialog>;
}

export default function App() {
  const [session, updateSession] = useState<Session | null>(loadSession);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [demo, setDemo] = useState(() => readStored('hnr-demo-rooms', demoRooms));
  const [appearance, setAppearance] = useState<Record<string, Appearance>>({});
  const [modal, setModal] = useState<Modal>(null);
  const [selected, setSelected] = useState<Room | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [layout, setLayout] = useState<'grid'|'list'>('grid');
  const [sort, setSort] = useState('default');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [inviteValue, setInviteValue] = useState('');
  const [dice, setDice] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const demoMode = !session;
  const userId = session?.id || DEMO_USER;
  const activeRooms = demoMode ? demo : rooms;
  const appearanceKey = `hnr-appearance:${session?.id || 'demo'}`;

  useEffect(() => { const sync = () => updateSession(loadSession()); window.addEventListener('session-change', sync); return () => window.removeEventListener('session-change', sync); }, []);
  useEffect(() => { setAppearance(readStored(appearanceKey, demoMode ? demoAppearance : {})); setSelected(null); setLoadError(''); }, [appearanceKey, demoMode]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 4500); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => {
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.has('invite')) { setInviteValue(location.href); setModal(session ? 'join' : 'login'); }
  }, [session?.id]);
  useEffect(() => { if (session) void refreshRooms(); else setRooms([]); }, [session?.id]);
  useEffect(() => { document.title = `${selected?.roomName || 'Мои игры'} · Happy Noiizy Rooms`; }, [selected]);
  useEffect(() => { setNote(selected ? readStored(`hnr-note:${userId}:${selected.roomId}`, '') : ''); }, [selected?.roomId, userId]);

  async function refreshRooms() {
    if (!session) return;
    setLoading(true); setLoadError('');
    try {
      const owned = await api.rooms();
      const joined = readStored<string[]>(`hnr-joined:${session.id}`, []);
      const results = await Promise.allSettled(joined.filter(id => !owned.some(r => r.roomId === id)).map(id => api.room(id)));
      const available = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
      // Keep IDs on transient failures, remove only confirmed inaccessible rooms.
      const kept = joined.filter(id => {
        const index = joined.filter(x => !owned.some(r => r.roomId === x)).indexOf(id);
        const result = results[index];
        return !result || result.status === 'fulfilled' || !(result.reason instanceof ApiError) || ![403,404].includes(result.reason.status);
      });
      store(`hnr-joined:${session.id}`, kept);
      setRooms([...owned, ...available]);
      if (results.some(r => r.status === 'rejected' && (!(r.reason instanceof ApiError) || ![403,404].includes(r.reason.status)))) setLoadError('Часть приглашённых комнат не удалось загрузить. Повторите обновление.');
    } catch (err) { setLoadError(errorText(err)); } finally { setLoading(false); }
  }
  function open(value: Modal) { setError(''); setModal(value); setMobileNav(false); }
  function saveAppearance(id: string, value: Appearance) {
    const next = { ...appearance, [id]: value }; setAppearance(next); store(appearanceKey, next);
  }
  function design(room: Room) { return appearance[room.roomId] || defaultAppearance; }
  function updateDemo(next: Room[]) { setDemo(next); store('hnr-demo-rooms', next); }
  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setError('');
    try {
      const username = String(data.get('username')).trim(); const password = String(data.get('password'));
      if (modal === 'register') await api.register(username, password);
      const result = await api.login(username, password); setSession(result); setModal(null); setToast(`С возвращением, ${result.userName}!`);
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  }
  async function saveRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setError('');
    try {
      const name = String(data.get('name')).trim();
      let room: Room;
      if (modal === 'edit' && selected) {
        room = demoMode ? { ...selected, roomName: name } : await api.rename(selected.roomId, name);
        if (demoMode) updateDemo(demo.map(r => r.roomId === room.roomId ? room : r));
        else setRooms(rooms.map(r => r.roomId === room.roomId ? room : r));
        setSelected(room);
      } else {
        room = demoMode ? { roomId: crypto.randomUUID(), roomName: name, inviteCode: crypto.randomUUID().slice(0,8), ownerId: userId, players: { [userId]: 'GM' } } : await api.create(name);
        if (demoMode) updateDemo([...demo, room]); else setRooms([...rooms, room]);
      }
      saveAppearance(room.roomId, { cover: String(data.get('cover')) as Appearance['cover'], system: String(data.get('system')), description: String(data.get('description')), favorite: appearance[room.roomId]?.favorite || false });
      setModal(null); setToast(modal === 'edit' ? 'Комната обновлена' : 'Новая история начинается. Комната создана!');
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  }
  async function joinRoom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (demoMode) throw new Error('Войдите в аккаунт, чтобы присоединиться к настоящей игре.');
      const { id, code } = parseInvite(inviteValue);
      let room: Room;
      try { room = await api.join(id, code); } catch (err) { if (err instanceof ApiError && err.status === 409) room = await api.room(id); else throw err; }
      const key = `hnr-joined:${userId}`; store(key, [...new Set([...readStored<string[]>(key, []), room.roomId])]);
      setRooms(previous => [...previous.filter(r => r.roomId !== room.roomId), room]); setSelected(room); setModal(null); location.hash = ''; setToast('Вы присоединились к приключению!');
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  }
  async function removeRoom() {
    if (!selected) return; setBusy(true); setError('');
    try {
      if (demoMode) updateDemo(demo.filter(r => r.roomId !== selected.roomId));
      else {
        if (selected.ownerId === userId) await api.remove(selected.roomId); else await api.leave(selected.roomId);
        setRooms(rooms.filter(r => r.roomId !== selected.roomId));
        const key = `hnr-joined:${userId}`; store(key, readStored<string[]>(key, []).filter(id => id !== selected.roomId));
      }
      setSelected(null); setModal(null); setToast('Готово. Комната убрана из ваших игр.');
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  }
  async function copyInvite(room: Room) {
    try {
      if (demoMode) { setToast('Это демо-комната. Для настоящих приглашений войдите и создайте игру.'); return; }
      await navigator.clipboard.writeText(`${location.origin}/#room=${room.roomId}&invite=${encodeURIComponent(room.inviteCode)}`);
      setToast('Приглашение скопировано. Отправьте его друзьям!');
    } catch { setInviteValue(`${location.origin}/#room=${room.roomId}&invite=${encodeURIComponent(room.inviteCode)}`); open('join'); setToast('Скопируйте ссылку из поля приглашения'); }
  }
  async function logout() {
    if (session) { try { await api.logout(session.refreshToken); } catch { setToast('Локальный выход выполнен. Серверный отзыв токена не подтверждён.'); } }
    setSession(null); setSelected(null);
  }
  const visible = activeRooms.filter(room => {
    const own = room.ownerId === userId;
    return room.roomName.toLocaleLowerCase().includes(search.toLocaleLowerCase()) && (filter === 'all' || filter === 'gm' && own || filter === 'player' && !own || filter === 'favorite' && design(room).favorite);
  }).sort((a,b) => sort === 'name' ? a.roomName.localeCompare(b.roomName, 'ru') : sort === 'default' ? 0 : b.roomName.localeCompare(a.roomName, 'ru'));
  const ownCount = activeRooms.filter(room => room.ownerId === userId).length;
  const panel = selected && design(selected);

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'mobile-open' : ''}`}>
      <a href="#" className="brand" onClick={event => { event.preventDefault(); setSelected(null); }}><span className="brand-icon"><Dices size={25} /></span><span>happy<span className="brand-second">noiizy rooms<span className="brand-dot">.</span></span></span></a>
      <div className="workspace-label">ВАШЕ ПРОСТРАНСТВО</div>
      <nav aria-label="Главная навигация"><button className={!selected ? 'nav-item active' : 'nav-item'} onClick={() => { setSelected(null); setFilter('all'); setMobileNav(false); }}><Grid2X2 size={19} /> Мои игры <span className="nav-count">{activeRooms.length}</span></button>
        <button className={`nav-item ${filter === 'favorite' ? 'marked' : ''}`} onClick={() => { setSelected(null); setFilter('favorite'); setMobileNav(false); }}><Star size={19} /> Избранное</button>
        <button className="nav-item" onClick={() => open('join')}><Compass size={19} /> По приглашению <span className="nav-external"><ArrowRight size={15}/></span></button>
      </nav>
      <div className="sidebar-divider"/><div className="workspace-label">ЗА ИГРОВЫМ СТОЛОМ</div>
      <nav aria-label="Инструменты"><button className="nav-item" onClick={() => open('dice')}><Dice5 size={19}/> Бросить кости</button><button className="nav-item" onClick={() => open('help')}><BookOpen size={19}/> С чего начать</button></nav>
      <div className="sidebar-bottom"><div className="companion-card"><div className="companion-symbol"><Sparkles size={21}/><span className="tiny-label">СКОРО</span></div><h3>Ещё один герой<br/>в вашей истории</h3><p>AI-компаньоны для тех,<br/>кто не дошёл до таверны.</p></div><button className="help-link" onClick={() => open('help')}><CircleHelp size={17}/> Нужна помощь? <ExternalLink size={13}/></button>
        <button className="profile" onClick={() => open(session ? 'help' : 'login')}><span className="avatar">{session?.userName.slice(0,2).toUpperCase() || 'ПС'}</span><span><strong>{session?.userName || 'Путешественник'}</strong><small>{demoMode ? 'Демо-пространство' : 'Искатель приключений'}</small></span><ChevronDown size={15}/></button>
      </div>
    </aside>
    <div className="main-shell">
      <header className="topbar"><div className="breadcrumbs"><button className="icon-button mobile-toggle" aria-label="Открыть меню" onClick={() => setMobileNav(!mobileNav)}><Menu size={21}/></button><span>Моё пространство</span><ChevronRight size={13}/><strong>{selected ? 'Комната' : 'Мои игры'}</strong></div><div className="topbar-actions"><span className="status-light"/> <span className="topbar-caption">Время для приключений</span><span className="topbar-separator"/>{session ? <button className="text-button" onClick={() => void logout()}><LogOut size={16}/> Выйти</button> : <button className="text-button" onClick={() => open('login')}><LogIn size={16}/> Войти в аккаунт</button>}</div></header>
      <main>
      {selected && panel ? <>
        <button className="back-link" onClick={() => setSelected(null)}><ArrowLeft size={16}/> Все мои игры</button>
        <section className={`room-hero landscape ${panel.cover}`}><div className="hero-shade"/><div className="room-hero-content"><span className="pill">{panel.system}</span><h1>{selected.roomName}</h1><p>{panel.description || 'У каждой великой истории есть начало. Соберите друзей — и напишите свою.'}</p><div className="hero-buttons"><button className="button primary" onClick={() => void copyInvite(selected)}><Copy size={17}/> Пригласить друзей</button>{selected.ownerId === userId && <button className="button glass" onClick={() => open('edit')}><Settings2 size={17}/> Настроить комнату</button>}</div></div><span className="hero-coordinate">ВАША ИСТОРИЯ / ВАШИ ПРАВИЛА</span></section>
        <div className="room-layout"><section className="panel participants"><div className="section-title"><h2>За игровым столом</h2><span className="muted">{Object.keys(selected.players).length} участника</span></div><p className="muted">Приключения лучше в хорошей компании.</p>{Object.entries(selected.players).map(([id,role], index) => <div className="participant" key={id}><span className={`avatar tone-${index%4}`}>{id === userId ? (session?.userName.slice(0,2).toUpperCase() || 'ВЫ') : id.slice(0,2).toUpperCase()}</span><span><strong>{id === userId ? `${session?.userName || 'Путешественник'} (вы)` : demoMode ? id : `Игрок ${id.slice(0,8)}`}</strong><small>{role === 'GM' ? 'Мастер игры' : 'Игрок'}</small></span>{role === 'GM' && <Crown size={17} className="gold"/>}</div>)}<button className="button secondary wide" onClick={() => void copyInvite(selected)}><Plus size={16}/> Пригласить участника</button></section>
        <section className="panel journal"><div className="section-title"><h2>Заметки к приключению</h2><BookOpen size={19}/></div><label htmlFor="journal" className="muted">Ваш личный блокнот · сохраняется в этом браузере</label><textarea id="journal" value={note} placeholder="Имена NPC, зацепки, планы на следующую сессию…" onChange={event => { setNote(event.target.value); store(`hnr-note:${userId}:${selected.roomId}`,event.target.value); }}/><div className="journal-footer"><span><Check size={14}/> Сохранено локально</span><button className="text-button" onClick={() => open('dice')}><Dices size={17}/> Бросить кости</button></div></section></div>
        <div className="room-footer"><span><Shield size={15}/> {selected.ownerId === userId ? 'Вы — мастер этой комнаты' : 'Вы — участник этой комнаты'}</span><button className="text-button danger" onClick={() => open('delete')}>{selected.ownerId === userId ? <Trash2 size={16}/> : <DoorOpen size={16}/>} {selected.ownerId === userId ? 'Удалить комнату' : 'Покинуть комнату'}</button></div>
      </> : <>
        <section className="page-heading"><div><div className="eyebrow">СОБИРАЙТЕ ДРУЗЕЙ. СОЗДАВАЙТЕ ИСТОРИИ.</div><h1>Ваши приключения<span className="accent">.</span></h1><p>Все ваши миры — за одним игровым столом.</p></div><button className="button primary" onClick={() => open('create')}><Plus size={19}/> Создать игру</button></section>
        <section className="feature-hero landscape mountains"><div className="hero-shade"/><div className="hero-copy"><span className="hero-kicker"><span/> ВАША СЛЕДУЮЩАЯ ГЛАВА</span><h2>Большие истории<br/>начинаются с «привет».</h2><p>Пригласите друзей, выберите мир.<br/>Всё остальное решат ваши кости.</p><button className="button hero-button" onClick={() => open('create')}>Начать новую историю <ArrowRight size={17}/></button></div><div className="hero-emblem" aria-hidden="true"><svg viewBox="0 0 200 220"><path d="m100 8 83 48v108l-83 48-83-48V56Zm0 0L55 115l45 97 45-97L100 8ZM17 56l128 59 38-59M17 164l38-49 128 49M17 56l38 59 45-107M183 56l-38 59-45 97"/></svg></div><span className="hero-coordinate">БЕСКОНЕЧНО МИРОВ. ОДИН ВАШ.</span></section>
        <section className="games-section"><div className="games-heading"><div className="section-title"><h2>Мои игры</h2><span className="count-badge">{activeRooms.length.toString().padStart(2,'0')}</span></div><button className="text-button" onClick={() => open('join')}><Users size={16}/> У меня есть приглашение <ArrowRight size={15}/></button></div>
        {demoMode && <div className="demo-banner"><span><Sparkles size={15}/><strong>Загляните в ваши будущие приключения.</strong> Сейчас открыт демо-режим.</span><button onClick={() => open('register')}>Создать аккаунт <ArrowRight size={14}/></button></div>}
        <div className="games-toolbar"><div className="tabs" role="tablist" aria-label="Фильтр игр">{([['all','Все игры',activeRooms.length],['gm','Я мастер',ownCount],['player','Я игрок',activeRooms.length-ownCount],['favorite','Избранное',null]] as const).map(([id,label,count]) => <button role="tab" aria-selected={filter===id} className={filter===id?'selected':''} key={id} onClick={() => setFilter(id)}>{label}{count !== null && <span>{count}</span>}</button>)}</div><div className="view-switch"><button className={layout==='grid'?'active':''} aria-label="Плитки" aria-pressed={layout==='grid'} onClick={() => setLayout('grid')}><Grid2X2 size={17}/></button><button className={layout==='list'?'active':''} aria-label="Список" aria-pressed={layout==='list'} onClick={() => setLayout('list')}><LayoutList size={18}/></button></div></div>
        <div className="search-toolbar"><label className="search"><Search size={17}/><input aria-label="Найти игру" placeholder="Найти своё приключение…" value={search} onChange={event => setSearch(event.target.value)}/>{search && <button aria-label="Очистить поиск" onClick={() => setSearch('')}><X size={15}/></button>}</label><label className="sort"><ArrowDownUp size={14}/><select aria-label="Сортировка игр" value={sort} onChange={event => setSort(event.target.value)}><option value="default">Порядок добавления</option><option value="name">По названию: А–Я</option><option value="reverse">По названию: Я–А</option></select></label></div>
        {loadError && <div className="error-banner" role="alert">{loadError}<button onClick={() => void refreshRooms()}>Повторить</button></div>}
        {loading ? <div className="loading-state"><span className="spinner"/> Собираем ваши приключения…</div> : <div className={`games-grid ${layout==='list'?'list-view':''}`}>{visible.map((room,index) => { const style=design(room); const own=room.ownerId===userId; return <article className="game-card" key={room.roomId} style={{animationDelay:`${index*60}ms`}}><div className={`card-cover landscape ${style.cover}`}><button className="cover-open" aria-label={`Открыть игру ${room.roomName}`} onClick={() => setSelected(room)}/><span className="system-label">{style.system}</span><button className={`favorite-button ${style.favorite?'is-favorite':''}`} aria-label={`${style.favorite?'Убрать из избранного':'В избранное'}: ${room.roomName}`} aria-pressed={style.favorite} onClick={() => saveAppearance(room.roomId,{...style,favorite:!style.favorite})}><Star size={17} fill={style.favorite?'currentColor':'none'}/></button><span className={`role-badge ${own?'gm':''}`}>{own?<Crown size={12}/>:<Swords size={12}/>} {own?'ВЫ — МАСТЕР':'ВЫ — ИГРОК'}</span></div><div className="card-body"><h3><button onClick={() => setSelected(room)}>{room.roomName}</button></h3><p>{style.description || 'Здесь начинается новая история. Соберите свою команду.'}</p><div className="card-members"><div className="avatar-stack">{Object.keys(room.players).slice(0,4).map((id,i) => <span key={id} className={`mini-avatar tone-${i}`} title={id===userId?'Вы':demoMode?id:'Игрок'}>{id===userId?'ВЫ':id.slice(0,1).toUpperCase()}</span>)}</div><span>{Object.keys(room.players).length} за столом</span><span className="card-session"><span/>{demoMode?'Демо-кампания':'Комната готова'}</span></div></div><div className="card-footer"><button className="enter-button" onClick={() => setSelected(room)}>Войти в комнату <ArrowRight size={16}/></button><button className="icon-button" aria-label={`Пригласить в ${room.roomName}`} onClick={() => void copyInvite(room)}><Copy size={16}/></button></div></article>; })}
        {filter==='all' && !search && <button className="create-card" onClick={() => open('create')}><span className="create-circle"><Plus size={24}/></span><strong>Здесь будет ваша история</strong><span>Новый мир ждёт своих героев</span><span className="create-card-link">Создать игру <ArrowRight size={15}/></span></button>}
        {!visible.length && (filter!=='all'||search) && <div className="empty-state"><Compass size={32}/><h3>Здесь пока тихо</h3><p>{search?'Попробуйте другое название игры.':filter==='favorite'?'Нажмите на звезду на обложке, чтобы сохранить игру.':'Создайте игру или присоединитесь по приглашению.'}</p><button className="text-button" onClick={() => { setSearch(''); setFilter('all'); }}>Показать все игры <ArrowRight size={15}/></button></div>}</div>}
        </section><section className="bottom-tip"><span className="tip-icon"><WandSparkles size={22}/></span><div><strong>Хорошей истории не нужен идеальный план.</strong><p>Нужны друзья, немного воображения и один удачный бросок.</p></div><button onClick={() => open('dice')} className="text-button">Проверим удачу? <ArrowRight size={16}/></button></section>
      </>}
      <footer className="footer"><span>© {new Date().getFullYear()} Happy Noiizy Rooms</span><span>Сделано для историй, которые останутся с вами. <Dices size={14}/></span></footer>
      </main>
    </div>
    {toast && <div className="toast" role="status"><Check size={18}/>{toast}<button aria-label="Закрыть уведомление" onClick={() => setToast('')}><X size={16}/></button></div>}
    {modal && <ModalBox title={{login:'С возвращением, герой',register:'У каждой истории есть начало',create:'Создайте свой мир',edit:'Настройки комнаты',join:'Вас ждут за столом',delete:selected?.ownerId===userId?'Удалить эту историю?':'Покинуть приключение?',help:'Ваш первый шаг к приключениям',dice:'Пусть решают кости'}[modal]} subtitle={modal==='login'?'Войдите, чтобы продолжить свои приключения.':modal==='register'?'Создайте аккаунт и соберите свою команду.':undefined} close={() => { if (!busy) setModal(null); }}>
      {error && <div className="form-error" role="alert">{error}</div>}
      {(modal==='login'||modal==='register') && <form onSubmit={event => void authenticate(event)}><label className="field">Имя пользователя<input name="username" autoComplete="username" required maxLength={30} placeholder="Как вас называть?"/></label><label className="field">Пароль<input name="password" type="password" autoComplete={modal==='register'?'new-password':'current-password'} required maxLength={50} placeholder="Ваш секретный пароль"/></label><button className="button primary wide" disabled={busy}>{busy?'Открываем двери…':modal==='login'?'Войти в аккаунт':'Создать аккаунт'}<ArrowRight size={17}/></button><p className="form-switch">{modal==='login'?'Ещё не с нами?':'Уже есть аккаунт?'} <button type="button" onClick={() => open(modal==='login'?'register':'login')}>{modal==='login'?'Зарегистрироваться':'Войти'}</button></p></form>}
      {(modal==='create'||modal==='edit') && <form onSubmit={event => void saveRoom(event)}><label className="field">Название приключения<input name="name" required maxLength={60} placeholder="Например, Тайны забытого побережья" defaultValue={modal==='edit'?selected?.roomName:''}/></label><div className="form-row"><label className="field">Игровая система<select name="system" defaultValue={modal==='edit'&&selected?design(selected).system:'Dungeons & Dragons'}><option>Dungeons & Dragons</option><option>Pathfinder</option><option>Call of Cthulhu</option><option>Своя система</option></select></label><label className="field">Обложка<select name="cover" defaultValue={modal==='edit'&&selected?design(selected).cover:'mountains'}>{Object.entries(covers).map(([key,name]) => <option key={key} value={key}>{name}</option>)}</select></label></div><label className="field">О чём эта история?<textarea name="description" maxLength={500} rows={3} placeholder="Пара слов, чтобы разжечь воображение…" defaultValue={modal==='edit'&&selected?design(selected).description:''}/></label><p className="field-hint">Система, обложка и описание сохраняются в этом браузере.{demoMode?' Это демо: комната будет создана только локально.':''}</p><button className="button primary wide" disabled={busy}>{busy?'Сохраняем…':modal==='edit'?'Сохранить изменения':'Создать игру'}<Plus size={17}/></button></form>}
      {modal==='join' && <form onSubmit={event => void joinRoom(event)}><p className="modal-copy">Попросите мастера скопировать приглашение из комнаты и отправить его вам.</p><label className="field">Ссылка-приглашение<input type="text" value={inviteValue} onChange={event => setInviteValue(event.target.value)} required placeholder="http://localhost:5173/#room=…&invite=…"/></label>{demoMode?<button type="button" className="button primary wide" onClick={() => open('login')}>Войти и присоединиться <LogIn size={17}/></button>:<button className="button primary wide" disabled={busy}>{busy?'Присоединяемся…':'Присоединиться к игре'}<ArrowRight size={17}/></button>}</form>}
      {modal==='delete' && <><p className="modal-copy">{selected?.ownerId===userId?'Комната и её состав будут удалены. Отменить это действие не получится.':'Комната исчезнет из ваших игр. Вы сможете вернуться по приглашению мастера.'}</p><div className="modal-actions"><button className="button secondary" onClick={() => setModal(null)} disabled={busy}>Остаться</button><button className="button destructive" onClick={() => void removeRoom()} disabled={busy}>{busy?'Подождите…':selected?.ownerId===userId?'Удалить комнату':'Покинуть комнату'}</button></div></>}
      {modal==='help' && <div className="guide"><div><span>01</span><section><h3>Соберите свой стол</h3><p>Создайте аккаунт и новую игру. Вы станете её мастером.</p></section></div><div><span>02</span><section><h3>Пригласите друзей</h3><p>Откройте комнату, скопируйте приглашение и отправьте его игрокам. Для вступления им понадобится аккаунт.</p></section></div><div><span>03</span><section><h3>Начните историю</h3><p>В комнате доступны список участников, личные заметки и броски костей. Карты, общий чат и AI-компаньоны появятся в следующих версиях.</p></section></div>{session && <p className="field-hint">Приглашённые комнаты запоминаются в этом браузере. На другом устройстве откройте приглашение ещё раз.</p>}<button className="button primary wide" onClick={() => open(demoMode?'register':'create')}>{demoMode?'Создать аккаунт':'Создать игру'}<ArrowRight size={17}/></button></div>}
      {modal==='dice' && <div className="dice-panel"><div className={`dice-result ${dice!==null?'rolled':''}`}><Dices size={44}/><strong aria-live="polite">{dice ?? '?'}</strong><span>{dice===20?'Критический успех!':dice===1?'У этой истории будет продолжение…':'Какую историю расскажет ваш бросок?'}</span></div><div className="dice-options">{[4,6,8,10,12,20,100].map(sides => <button className="button secondary" key={sides} onClick={() => { const range=0x100000000; const limit=range-range%sides; let value; do { value=crypto.getRandomValues(new Uint32Array(1))[0]; } while(value>=limit); setDice(value%sides+1); }}>d{sides}</button>)}</div><p className="field-hint">Личный бросок. Результат не отправляется другим участникам.</p></div>}
    </ModalBox>}
  </div>;
}
