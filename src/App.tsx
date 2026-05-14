import { useState, useMemo, useCallback, useEffect, ChangeEvent, useRef } from 'react';
import { Trophy, Users, LayoutDashboard, Calendar, ClipboardList, Plus, Minus, X, Printer, Settings, ChevronUp, ChevronDown, Image as ImageIcon, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Page, Match, TeamStats } from './types';
import { generateGroupLabel, calculateTime, buildInterleavedSequence } from './utils';
import { toPng, toJpeg } from 'html-to-image';
import { saveAs } from 'file-saver';
import { db, handleFirestoreError, OperationType, ensureAuth, signInWithGoogle, auth, getTournamentRef } from './lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

const MatchCard = ({ 
  match, 
  onUpdateScore, 
  onUpdatePenalty,
  onUpdateTime,
  onSetTeam, 
  teamLogos, 
  teamRanks, 
  isChampionship = false,
  isWhiteNames = false,
  selectedTeamName = null,
  setSelectedTeamName,
  key
}: { 
  match: Match, 
  onUpdateScore: (id: string, team: 1 | 2, val: string) => void,
  onUpdatePenalty?: (id: string, team: 1 | 2, val: string) => void,
  onUpdateTime?: (id: string, val: string) => void,
  onSetTeam: (id: string, team: 1 | 2, name: string) => void,
  teamLogos: Record<string, string>,
  teamRanks: Record<string, number>,
  isChampionship?: boolean,
  isWhiteNames?: boolean,
  selectedTeamName?: string | null,
  setSelectedTeamName?: (name: string | null) => void,
  key?: string | number
}) => {
  const isDraw = match.s1 !== null && match.s2 !== null && match.s1 === match.s2;

  return (
    <div className={`glass-card rounded-[2rem] overflow-hidden border-t-4 ${isChampionship ? 'border-primary shadow-[0_0_50px_rgba(212,175,55,0.2)]' : 'border-primary/50'} shadow-xl card-print w-full`}>
        <div className="bg-slate-900/40 p-4 border-b border-white/5 flex justify-between items-center px-8">
            <span className="text-xs font-black text-primary uppercase italic">{match.group} - คู่ที่ {match.idx + 1}</span>
            <div className="flex items-center gap-4">
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={match.time}
                    onChange={(e) => onUpdateTime?.(match.id, e.target.value)}
                    className="bg-transparent border-none text-[10px] sm:text-xs font-bold text-slate-500 w-12 sm:w-16 outline-none focus:text-primary text-center"
                  />
                  <span className="text-[10px] text-slate-500 font-bold print:hidden">น.</span>
                </div>
                <span className="hidden print:inline text-[10px] text-slate-500 font-bold">{match.time} น.</span>
            </div>
        </div>
        <div className="p-8 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-8 md:gap-4 relative">
            {/* Team 1 Slot */}
            <div 
                onClick={() => { 
                  if(selectedTeamName) { 
                    onSetTeam(match.id, 1, selectedTeamName); 
                    setSelectedTeamName?.(null);
                  } 
                }}
                className={`w-full p-4 rounded-3xl border-2 border-dashed transition-all cursor-pointer flex items-center justify-between h-20 sm:h-24 md:h-20 ${match.t1 ? 'border-primary bg-primary/5' : 'border-white/5 bg-black/20 hover:border-primary/50'}`}
            >
                <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                    {teamLogos[match.t1] ? (
                        <div className={`relative shrink-0 ${isChampionship ? 'scale-110 sm:scale-125 -rotate-12' : ''}`}>
                          <img src={teamLogos[match.t1]} className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl object-cover shadow-lg ${isChampionship ? 'bg-transparent' : ''}`} alt="" />
                        </div>
                    ) : (
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-white/5 flex items-center justify-center text-[10px] text-slate-600 border border-white/5 shrink-0">LOGO</div>
                    )}
                    <span 
                      title={match.t1 || match.t1Placeholder || ''}
                      className={`font-bold text-sm sm:text-base md:text-xl leading-tight line-clamp-2 ${match.t1 ? (isWhiteNames ? 'text-white' : (teamRanks[match.t1] === 1 ? 'text-green-400' : teamRanks[match.t1] === 2 ? 'text-red-400' : 'text-white')) : 'text-slate-700 italic'}`}
                    >
                        {match.t1 || match.t1Placeholder || 'ระบุทีมที่ 1'}
                    </span>
                    {isDraw && match.p1 !== undefined && match.p1 !== null && (
                      <span className="text-xs sm:text-sm font-black text-primary shrink-0 ml-1">({match.p1})</span>
                    )}
                </div>
                {match.t1 && (
                    <button onClick={(e) => { e.stopPropagation(); onSetTeam(match.id, 1, ''); }} className="text-red-500 no-print hover:scale-110 transition-transform ml-2">
                        <X className="w-5 h-5" />
                    </button>
                )}
            </div>

            {/* VS Indicator & Scores */}
            <div className="flex flex-col items-center gap-2 shrink-0 px-2 print:hidden">
               <div className="flex items-center gap-4 sm:gap-6">
                <input
                    type="number"
                    value={match.s1 === null ? '' : match.s1}
                    onChange={(e) => onUpdateScore(match.id, 1, e.target.value)}
                    placeholder="?"
                    className="w-14 h-14 sm:w-16 sm:h-16 bg-black/60 border-2 border-slate-700 rounded-3xl text-center font-black text-2xl sm:text-3xl text-primary outline-none focus:border-primary transition-all hover:scale-105"
                />
                <div className="text-center">
                    <div className="text-[12px] font-black italic text-primary uppercase mb-1">VS</div>
                    <div className="h-0.5 w-8 bg-gradient-to-r from-transparent via-primary to-transparent" />
                </div>
                <input
                    type="number"
                    value={match.s2 === null ? '' : match.s2}
                    onChange={(e) => onUpdateScore(match.id, 2, e.target.value)}
                    placeholder="?"
                    className="w-14 h-14 sm:w-16 sm:h-16 bg-black/60 border-2 border-slate-700 rounded-3xl text-center font-black text-2xl sm:text-3xl text-primary outline-none focus:border-primary transition-all hover:scale-105"
                />
               </div>
               
               {isDraw && onUpdatePenalty && (
                 <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4">
                    <input
                      type="number"
                      value={match.p1 === null || match.p1 === undefined ? '' : match.p1}
                      onChange={(e) => onUpdatePenalty(match.id, 1, e.target.value)}
                      placeholder="P"
                      className="w-10 h-10 bg-primary/10 border border-primary/30 rounded-xl text-center font-bold text-lg text-primary outline-none"
                    />
                    <span className="text-[10px] font-black text-slate-500 uppercase">Penalty</span>
                    <input
                      type="number"
                      value={match.p2 === null || match.p2 === undefined ? '' : match.p2}
                      onChange={(e) => onUpdatePenalty(match.id, 2, e.target.value)}
                      placeholder="P"
                      className="w-10 h-10 bg-primary/10 border border-primary/30 rounded-xl text-center font-bold text-lg text-primary outline-none"
                    />
                 </motion.div>
               )}
            </div>

            {/* Printed Score Overlay */}
            <div className="hidden print:flex flex-col items-center gap-2 shrink-0 px-4">
                <div className="flex items-center justify-center gap-10">
                  <div className="text-5xl font-black">{match.s1 ?? '-'}</div>
                  <div className="text-xl font-bold text-slate-400">/</div>
                  <div className="text-5xl font-black">{match.s2 ?? '-'}</div>
                </div>
                {isDraw && match.p1 !== null && match.p2 !== null && match.p1 !== undefined && match.p2 !== undefined && (
                  <div className="text-xl font-bold text-primary italic">({match.p1}) - ({match.p2})</div>
                )}
            </div>

            {/* Team 2 Slot */}
            <div 
                onClick={() => { 
                  if(selectedTeamName) { 
                    onSetTeam(match.id, 2, selectedTeamName); 
                    setSelectedTeamName?.(null);
                  } 
                }}
                className={`w-full p-4 rounded-3xl border-2 border-dashed transition-all cursor-pointer flex items-center justify-between md:flex-row-reverse h-20 sm:h-24 md:h-20 ${match.t2 ? 'border-primary bg-primary/5' : 'border-white/5 bg-black/20 hover:border-primary/50'}`}
            >
                <div className="flex items-center gap-3 sm:gap-4 md:flex-row-reverse text-right md:text-left min-w-0 flex-1 justify-end md:justify-start">
                    {teamLogos[match.t2] ? (
                        <div className={`relative shrink-0 ${isChampionship ? 'scale-110 sm:scale-125 rotate-12' : ''}`}>
                          <img src={teamLogos[match.t2]} className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl object-cover shadow-lg ${isChampionship ? 'bg-transparent' : ''}`} alt="" />
                        </div>
                    ) : (
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl bg-white/5 flex items-center justify-center text-[10px] text-slate-600 border border-white/5 shrink-0">LOGO</div>
                    )}
                    <span 
                      title={match.t2 || match.t2Placeholder || ''}
                      className={`font-bold text-sm sm:text-base md:text-xl leading-tight line-clamp-2 ${match.t2 ? (isWhiteNames ? 'text-white' : (teamRanks[match.t2] === 1 ? 'text-green-400' : teamRanks[match.t2] === 2 ? 'text-red-400' : 'text-white')) : 'text-slate-700 italic'}`}
                    >
                        {match.t2 || match.t2Placeholder || 'ระบุทีมที่ 2'}
                    </span>
                    {isDraw && match.p2 !== undefined && match.p2 !== null && (
                      <span className="text-xs sm:text-sm font-black text-primary shrink-0 mr-1">({match.p2})</span>
                    )}
                </div>
                {match.t2 && (
                    <button onClick={(e) => { e.stopPropagation(); onSetTeam(match.id, 2, ''); }} className="text-red-500 no-print hover:scale-110 transition-transform mr-2">
                        <X className="w-5 h-5" />
                    </button>
                )}
            </div>
        </div>
    </div>
  );
};

export default function App() {
  const [activePage, setActivePage] = useState<Page>(Page.SETUP);
  const [appTitle, setAppTitle] = useState('โปรแกรมจัดการแข่งขันฟุตบอล 7 คน');
  const [teamNamesInput, setTeamNamesInput] = useState('');
  const [numGroups, setNumGroups] = useState(8);
  const [matchDuration, setMatchDuration] = useState(20);
  const [startTime, setStartTime] = useState('09:00');
  
  const [groupAssignments, setGroupAssignments] = useState<Record<string, string>>({});
  const [groupSlotCounts, setGroupSlotCounts] = useState<Record<string, number>>({});
  const [matches, setMatches] = useState<Match[]>([]);
  const [selectedTeamName, setSelectedTeamName] = useState<string | null>(null);
  const [boardViewMode, setBoardViewMode] = useState<'name' | 'logo'>('name');
  const [teamLogos, setTeamLogos] = useState<Record<string, string>>({}); // name -> base64/url
  const [theme, setTheme] = useState<string>('gold');
  const [fontSettings, setFontSettings] = useState({
    headerFont: 'Kanit, sans-serif',
    bodyFont: 'Kanit, sans-serif',
    headerSize: 36, // in px
    bodySize: 14,   // in px
  });
  const [standingsFont, setStandingsFont] = useState('Kanit, sans-serif');
  const [boardDesign, setBoardDesign] = useState({
    headerColor: '#D4AF37', // primary
    groupTitleColor: '#ffffff',
    teamNameColor: '#ffffff',
    teamNameSize: 24, // in px
    teamNameFont: 'Kanit, sans-serif',
    showNameInLogoMode: false,
    logoSize: 120, // in px
  });
  const [isBoardSettingsOpen, setIsBoardSettingsOpen] = useState(false);
  const [knockout16Matches, setKnockout16Matches] = useState<Match[]>([]);
  const [knockout8Matches, setKnockout8Matches] = useState<Match[]>([]);
  const [knockoutSemiMatches, setKnockoutSemiMatches] = useState<Match[]>([]);
  const [knockoutFinalMatch, setKnockoutFinalMatch] = useState<Match[]>([]);
  const [isKnockoutTeamsListOpen, setIsKnockoutTeamsListOpen] = useState(true);
  const [standingsFilter, setStandingsFilter] = useState<string[]>([]); // Empty means show subset/paged

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Initial Load from Firestore
  useEffect(() => {
    const loadData = async () => {
      try {
        const user = await ensureAuth();
        
        // Try personal doc first
        let tournamentDoc = await getDoc(getTournamentRef());
        
        // Fallback to 'default' if personal doesn't exist
        if (!tournamentDoc.exists()) {
           tournamentDoc = await getDoc(doc(db, 'tournaments', 'default'));
        }

        let finalData = null;

        if (tournamentDoc.exists()) {
          finalData = tournamentDoc.data();
        } else {
          // Fallback to local storage if no cloud data exists yet
          const saved = localStorage.getItem('tournament_master_save');
          if (saved) {
            try {
              finalData = JSON.parse(saved);
            } catch (e) {
              console.error("Failed to parse local data", e);
            }
          }
        }

        if (finalData) {
          if (finalData.activePage) setActivePage(finalData.activePage as Page);
          if (finalData.appTitle) setAppTitle(finalData.appTitle);
          if (finalData.teamNamesInput !== undefined) setTeamNamesInput(finalData.teamNamesInput);
          if (finalData.numGroups) setNumGroups(finalData.numGroups);
          if (finalData.matchDuration) setMatchDuration(finalData.matchDuration);
          if (finalData.startTime) setStartTime(finalData.startTime);
          if (finalData.groupAssignments) setGroupAssignments(finalData.groupAssignments);
          if (finalData.groupSlotCounts) setGroupSlotCounts(finalData.groupSlotCounts);
          if (finalData.matches) setMatches(finalData.matches);
          if (finalData.boardViewMode) setBoardViewMode(finalData.boardViewMode);
          if (finalData.teamLogos) setTeamLogos(finalData.teamLogos);
          if (finalData.fontSettings) setFontSettings(finalData.fontSettings);
          if (finalData.standingsFont) setStandingsFont(finalData.standingsFont);
          if (finalData.boardDesign) setBoardDesign(finalData.boardDesign);
          if (finalData.knockout16Matches) setKnockout16Matches(finalData.knockout16Matches);
          if (finalData.knockout8Matches) setKnockout8Matches(finalData.knockout8Matches);
          if (finalData.knockoutSemiMatches) setKnockoutSemiMatches(finalData.knockoutSemiMatches);
          if (finalData.knockoutFinalMatch) setKnockoutFinalMatch(finalData.knockoutFinalMatch);
          if (finalData.theme) setTheme(finalData.theme);
          if (finalData.lastSavedAtLocal) setLastSaved(finalData.lastSavedAtLocal);
        }
      } catch (error: any) {
        console.error('Error loading data:', error);
        setLoadError(error.message);
      } finally {
        setIsInitialLoading(false);
      }
    };
    loadData();
  }, []);

  // Auto-save logic
  useEffect(() => {
    if (isInitialLoading) return;

    // Local Storage Backup (Always)
    const timestamp = new Date().toLocaleTimeString('th-TH');
    const localData = {
      activePage, appTitle, teamNamesInput, numGroups, matchDuration, startTime,
      groupAssignments, groupSlotCounts, matches, boardViewMode, teamLogos,
      fontSettings, standingsFont, boardDesign, knockout16Matches,
      knockout8Matches, knockoutSemiMatches, knockoutFinalMatch, theme,
      lastSavedAtLocal: timestamp
    };
    localStorage.setItem('tournament_master_save', JSON.stringify(localData));
    setLastSaved(timestamp);

    const saveData = async () => {
      // Only cloud save if we are authenticated
      if (!auth.currentUser) return;

      setIsSaving(true);
      try {
        const dataToSave = {
          ...localData,
          updatedAt: serverTimestamp(),
        };
        await setDoc(getTournamentRef(), dataToSave);
      } catch (error) {
        // If restricted, we might have lost auth or it's restricted
        console.warn('Cloud save failed, local save preserved.', error);
      } finally {
        setIsSaving(false);
      }
    };

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(saveData, 3000); // 3 seconds debounce for cloud

    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [
    isInitialLoading,
    activePage,
    appTitle,
    teamNamesInput,
    numGroups,
    matchDuration,
    startTime,
    groupAssignments,
    groupSlotCounts,
    matches,
    boardViewMode,
    teamLogos,
    fontSettings,
    standingsFont,
    boardDesign,
    knockout16Matches,
    knockout8Matches,
    knockoutSemiMatches,
    knockoutFinalMatch
  ]);

  // Cleaning function for team names
  const cleanTeamNames = (input: string) => {
    return input.split('\n').map(line => {
      // Remove leading digits, dots, spaces (e.g. "1. Team" or "1.Team" or "1 Team")
      // ^\d+ matches digits at start
      // [\s.]* matches any spaces or dots
      return line.replace(/^\d+[\s.]*/, '').trim();
    }).filter(line => line !== "").join('\n');
  };

  const handleTeamNamesChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setTeamNamesInput(cleanTeamNames(e.target.value));
  };

  // Apply Font & Theme Settings
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.style.setProperty('--app-header-font', fontSettings.headerFont);
    root.style.setProperty('--app-body-font', fontSettings.bodyFont);
    root.style.setProperty('--app-header-size', `${fontSettings.headerSize}px`);
    root.style.setProperty('--app-body-size', `${fontSettings.bodySize}px`);
    root.style.setProperty('--app-standings-font', standingsFont);
    root.style.setProperty('--board-header-color', boardDesign.headerColor);
    root.style.setProperty('--board-group-title-color', boardDesign.groupTitleColor);
    root.style.setProperty('--board-team-name-color', boardDesign.teamNameColor);
    root.style.setProperty('--board-team-name-size', `${boardDesign.teamNameSize}px`);
    root.style.setProperty('--board-team-name-font', boardDesign.teamNameFont);
  }, [fontSettings, standingsFont, boardDesign, theme]);

  const resetTournament = async () => {
    if (window.confirm('คุณต้องการรีเซ็ตข้อมูลทั้งหมดใช่หรือไม่? (ข้อมูลที่บันทึกไว้ในระบบจะหายไปทั้งหมด)')) {
      setIsSaving(true);
      try {
        const user = await ensureAuth();
        if (!user) {
          alert('กรุณาเปิดการใช้งานการบันทึกก่อน (Anonymous Auth)');
          return;
        }
        // Instead of wiping the document which violates the security rules (schema validation),
        // we'll just clear the local storage and reload. The record will be updated on next save.
        localStorage.removeItem('tournament_master_save');
        window.location.reload();
      } catch (error) {
        console.error('Error resetting tournament:', error);
      } finally {
        setIsSaving(false);
      }
    }
  };

  const manualCloudSave = async () => {
    setIsSaving(true);
    try {
      const user = await ensureAuth();
      if (!user) {
        alert('ไม่สามารถบันทึกได้: กรุณาเปิดการใช้งาน Anonymous Authentication ใน Firebase Console หรือเข้าสู่ระบบด้วย Google');
        return;
      }
      const localData = {
        activePage, appTitle, teamNamesInput, numGroups, matchDuration, startTime,
        groupAssignments, groupSlotCounts, matches, boardViewMode, teamLogos,
        fontSettings, standingsFont, boardDesign, knockout16Matches,
        knockout8Matches, knockoutSemiMatches, knockoutFinalMatch, theme,
        lastSavedAtLocal: new Date().toLocaleTimeString('th-TH')
      };
      await setDoc(getTournamentRef(), {
        ...localData,
        updatedAt: serverTimestamp(),
      });
      setLastSaved(new Date().toLocaleTimeString('th-TH'));
      alert('บันทึกข้อมูลลงระบบคลาวด์สำเร็จแล้ว!');
    } catch (error) {
      console.error('Manual save error:', error);
      alert('เกิดข้อผิดพลาดในการบันทึก กรุณาตรวจสอบอินเทอร์เน็ต');
    } finally {
      setIsSaving(false);
    }
  };

  const exportToJson = () => {
    const localData = {
      activePage, appTitle, teamNamesInput, numGroups, matchDuration, startTime,
      groupAssignments, groupSlotCounts, matches, boardViewMode, teamLogos,
      fontSettings, standingsFont, boardDesign, knockout16Matches,
      knockout8Matches, knockoutSemiMatches, knockoutFinalMatch, theme,
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(localData, null, 2)], { type: 'application/json' });
    saveAs(blob, `tournament-backup-${new Date().toLocaleDateString('th-TH')}.json`);
  };

  const importFromJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = JSON.parse(event.target?.result as string);
          if (data.activePage) setActivePage(data.activePage as Page);
          if (data.appTitle) setAppTitle(data.appTitle);
          if (data.teamNamesInput !== undefined) setTeamNamesInput(data.teamNamesInput);
          if (data.numGroups) setNumGroups(data.numGroups);
          if (data.matchDuration) setMatchDuration(data.matchDuration);
          if (data.startTime) setStartTime(data.startTime);
          if (data.groupAssignments) setGroupAssignments(data.groupAssignments);
          if (data.groupSlotCounts) setGroupSlotCounts(data.groupSlotCounts);
          if (data.matches) setMatches(data.matches);
          if (data.boardViewMode) setBoardViewMode(data.boardViewMode);
          if (data.teamLogos) setTeamLogos(data.teamLogos);
          if (data.fontSettings) setFontSettings(data.fontSettings);
          if (data.standingsFont) setStandingsFont(data.standingsFont);
          if (data.boardDesign) setBoardDesign(data.boardDesign);
          if (data.knockout16Matches) setKnockout16Matches(data.knockout16Matches);
          if (data.knockout8Matches) setKnockout8Matches(data.knockout8Matches);
          if (data.knockoutSemiMatches) setKnockoutSemiMatches(data.knockoutSemiMatches);
          if (data.knockoutFinalMatch) setKnockoutFinalMatch(data.knockoutFinalMatch);
          if (data.theme) setTheme(data.theme);
          alert('นำเข้าข้อมูลสำเร็จแล้ว!');
        } catch (err) {
          console.error('Import failed:', err);
          alert('ไฟล์ไม่ถูกต้อง กรุณาใช้ไฟล์สำรองที่ส่งออกจากโปรแกรมนี้เท่านั้น');
        }
      };
      reader.readAsText(file);
    }
  };

  const handleLogoUpload = (teamName: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setTeamLogos(prev => ({ ...prev, [teamName]: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const teamPool = useMemo(() => {
    const teams = teamNamesInput.split('\n').map(t => t.trim()).filter(t => t !== "");
    const assigned = Object.values(groupAssignments);
    return teams.filter(t => !assigned.includes(t));
  }, [teamNamesInput, groupAssignments]);

  const groupLabels = useMemo(() => {
    return Array.from({ length: numGroups }, (_, i) => generateGroupLabel(i));
  }, [numGroups]);

  const handleSlotClick = useCallback((key: string) => {
    if (!selectedTeamName) return;
    setGroupAssignments(prev => ({ ...prev, [key]: selectedTeamName }));
    setSelectedTeamName(null);
  }, [selectedTeamName]);

  const unassignTeam = useCallback((key: string) => {
    setGroupAssignments(prev => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const changeSlotCount = useCallback((group: string, delta: number) => {
    setGroupSlotCounts(prev => {
      const current = prev[group] || 3;
      const next = Math.max(2, current + delta);
      return { ...prev, [group]: next };
    });
    
    if (delta < 0) {
      const currentCount = groupSlotCounts[group] || 3;
      const key = `${group}-${currentCount - 1}`;
      unassignTeam(key);
    }
  }, [groupSlotCounts, unassignTeam]);

  const clearAssignments = useCallback(() => {
    setGroupAssignments({});
  }, []);

  const autoDistribute = useCallback(() => {
    let available = [...teamPool].sort(() => Math.random() - 0.5);
    let newAssignments = { ...groupAssignments };
    let idx = 0;

    for (const g of groupLabels) {
      const slots = groupSlotCounts[g] || 3;
      for (let j = 0; j < slots; j++) {
        const key = `${g}-${j}`;
        if (!newAssignments[key] && available[idx]) {
          newAssignments[key] = available[idx++];
        }
      }
    }
    setGroupAssignments(newAssignments);
  }, [teamPool, groupLabels, groupSlotCounts, groupAssignments]);

  const resolveTeam = useCallback((m: Match, teamNum: 1 | 2, allMatches: Match[]): string => {
    const source = teamNum === 1 ? m.t1Source : m.t2Source;
    const fallback = teamNum === 1 ? m.t1 : m.t2;

    if (!source || source.type === 'fixed') return fallback;

    const sourceMatch = allMatches.find(sm => sm.id === source.matchId);
    if (!sourceMatch) return fallback;

    if (sourceMatch.s1 === null || sourceMatch.s2 === null) {
      const typeLabel = source.type === 'win' ? 'ผู้ชนะ' : 'ผู้แพ้';
      return `${typeLabel}คู่ที่ ${sourceMatch.idx + 1}`;
    }

    const t1 = resolveTeam(sourceMatch, 1, allMatches);
    const t2 = resolveTeam(sourceMatch, 2, allMatches);

    if (sourceMatch.s1 === sourceMatch.s2) {
      const p1 = sourceMatch.p1;
      const p2 = sourceMatch.p2;
      if (p1 !== null && p2 !== null && p1 !== undefined && p2 !== undefined && p1 !== p2) {
        const pWinner = p1 > p2 ? t1 : t2;
        const pLoser = p1 > p2 ? t2 : t1;
        return source.type === 'win' ? pWinner : pLoser;
      }
      return source.type === 'win' ? t1 : t2; // Default to T1 for draw
    }

    const winner = sourceMatch.s1 > sourceMatch.s2 ? t1 : t2;
    const loser = sourceMatch.s1 > sourceMatch.s2 ? t2 : t1;

    return source.type === 'win' ? winner : loser;
  }, []);

  const resolvedMatches = useMemo(() => {
    return matches.map(m => ({
      ...m,
      t1Resolved: resolveTeam(m, 1, matches),
      t2Resolved: resolveTeam(m, 2, matches)
    }));
  }, [matches, resolveTeam]);

  const contentRef = useRef<HTMLDivElement>(null);

  const handleSaveImage = () => {
    if (contentRef.current === null) return;

    // Filter out elements that shouldn't be in the image
    const filter = (node: HTMLElement) => {
      const exclusionClasses = ['no-print', 'no-image'];
      if (node.classList) {
        return !exclusionClasses.some(cls => node.classList.contains(cls));
      }
      return true;
    };

    toJpeg(contentRef.current, { 
      cacheBust: true, 
      filter, 
      backgroundColor: '#020617',
      pixelRatio: 2,
      quality: 0.95,
      style: {
        padding: '24px'
      }
    })
      .then((dataUrl) => {
        saveAs(dataUrl, `tournament-${activePage}-${Date.now()}.jpg`);
      })
      .catch((err) => {
        console.error('Image generation failed:', err);
        alert('เกิดข้อผิดพลาดในการบันทึกรูปภาพ กรุณาลองใหม่อีกครั้ง');
      });
  };

  const generateTournament = useCallback(() => {
    let allMatches: Match[] = [];
    let matchIdx = 0;

    // Divide group labels into chunks of 4 (for Block scheduling ABCD, EFGH...)
    const CHUNK_SIZE = 4;
    for (let i = 0; i < groupLabels.length; i += CHUNK_SIZE) {
      const chunk = groupLabels.slice(i, i + CHUNK_SIZE);
      const chunkMatches: Match[] = [];
      
      // Phase 1: All Match 1s for the chunk
      chunk.forEach(g => {
        const teams: string[] = [];
        const slots = groupSlotCounts[g] || 3;
        for (let j = 0; j < slots; j++) {
          const team = groupAssignments[`${g}-${j}`];
          if (team) teams.push(team);
        }
        
        if (teams.length >= 2) {
          chunkMatches.push({
            id: `m-${g}-1`,
            t1: teams[0],
            t2: teams[1],
            group: g,
            s1: null, s2: null,
            field: 1,
            idx: 0,
            time: ''
          });
        }
      });

      // Phase 2: All Match 2s (Winner 1 vs T3)
      chunk.forEach(g => {
        const teams: string[] = [];
        const slots = groupSlotCounts[g] || 3;
        for (let j = 0; j < slots; j++) {
          const team = groupAssignments[`${g}-${j}`];
          if (team) teams.push(team);
        }
        
        if (teams.length >= 3) {
          chunkMatches.push({
            id: `m-${g}-2`,
            t1: '',
            t2: teams[2],
            t1Source: { type: 'win', matchId: `m-${g}-1` },
            group: g,
            s1: null, s2: null,
            field: 1,
            idx: 0,
            time: ''
          });
        }
      });

      // Phase 3: All Match 3s (Loser 1 vs T3)
      chunk.forEach(g => {
        const teams: string[] = [];
        const slots = groupSlotCounts[g] || 3;
        for (let j = 0; j < slots; j++) {
          const team = groupAssignments[`${g}-${j}`];
          if (team) teams.push(team);
        }
        
        if (teams.length >= 3) {
          chunkMatches.push({
            id: `m-${g}-3`,
            t1: '',
            t2: teams[2],
            t1Source: { type: 'loss', matchId: `m-${g}-1` },
            group: g,
            s1: null, s2: null,
            field: 1,
            idx: 0,
            time: ''
          });
        }
      });

      // Assign time and indices to chunk matches
      chunkMatches.forEach(m => {
        m.idx = matchIdx;
        m.time = calculateTime(startTime, matchIdx * matchDuration);
        matchIdx++;
        allMatches.push(m);
      });
    }

    setMatches(allMatches);
    setActivePage(Page.SCHEDULE);
  }, [groupLabels, groupSlotCounts, groupAssignments, startTime, matchDuration]);

  const updateScore = (id: string, team: 1 | 2, val: string) => {
    setMatches(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, [team === 1 ? 's1' : 's2']: val === "" ? null : parseInt(val) };
      }
      return m;
    }));
  };

  const updateMatchTime = (id: string, val: string) => {
    setMatches(prev => prev.map(m => m.id === id ? { ...m, time: val } : m));
  };

  const updatePenalty = (id: string, team: 1 | 2, val: string) => {
    setMatches(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, [team === 1 ? 'p1' : 'p2']: val === "" ? null : parseInt(val) };
      }
      return m;
    }));
  };
  
  const generateKnockout16 = useCallback(() => {
    const knockoutMatches: Match[] = Array.from({ length: 8 }, (_, i) => ({
      id: `k16-${i}`,
      t1: '',
      t2: '',
      t1Placeholder: `ทีมอันดับ1 สลากหมายเลข ${i + 1}`,
      t2Placeholder: `ทีมอันดับ2 สลากหมายเลข ${i + 1}`,
      group: 'Knockout 16',
      s1: null,
      s2: null,
      field: 1,
      idx: i,
      time: calculateTime(startTime, i * matchDuration)
    }));
    setKnockout16Matches(knockoutMatches);
  }, [startTime, matchDuration]);

  const updateKnockoutScore = (id: string, team: 1 | 2, val: string) => {
    setKnockout16Matches(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, [team === 1 ? 's1' : 's2']: val === "" ? null : parseInt(val) };
      }
      return m;
    }));
  };

  const updateKnockoutTime = (id: string, val: string) => {
    setKnockout16Matches(prev => prev.map(m => m.id === id ? { ...m, time: val } : m));
  };

  const updateKnockoutPenalty = (id: string, team: 1 | 2, val: string) => {
    setKnockout16Matches(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, [team === 1 ? 'p1' : 'p2']: val === "" ? null : parseInt(val) };
      }
      return m;
    }));
  };

  const setKnockoutTeam = (matchId: string, teamNum: 1 | 2, teamName: string) => {
    setKnockout16Matches(prev => prev.map(m => {
      if (m.id === matchId) {
        return { ...m, [teamNum === 1 ? 't1' : 't2']: teamName };
      }
      return m;
    }));
  };

  const generateKnockout8 = useCallback(() => {
    const knockoutMatches: Match[] = Array.from({ length: 4 }, (_, i) => ({
      id: `k8-${i}`,
      t1: '',
      t2: '',
      group: 'Knockout 8',
      s1: null,
      s2: null,
      field: 1,
      idx: i,
      time: calculateTime(startTime, i * matchDuration)
    }));
    setKnockout8Matches(knockoutMatches);
  }, [startTime, matchDuration]);

  const updateKnockout8Score = (id: string, team: 1 | 2, val: string) => {
    setKnockout8Matches(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, [team === 1 ? 's1' : 's2']: val === "" ? null : parseInt(val) };
      }
      return m;
    }));
  };

  const updateKnockout8Time = (id: string, val: string) => {
    setKnockout8Matches(prev => prev.map(m => m.id === id ? { ...m, time: val } : m));
  };

  const updateKnockout8Penalty = (id: string, team: 1 | 2, val: string) => {
    setKnockout8Matches(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, [team === 1 ? 'p1' : 'p2']: val === "" ? null : parseInt(val) };
      }
      return m;
    }));
  };

  const setKnockout8Team = (matchId: string, teamNum: 1 | 2, teamName: string) => {
    setKnockout8Matches(prev => prev.map(m => {
      if (m.id === matchId) {
        return { ...m, [teamNum === 1 ? 't1' : 't2']: teamName };
      }
      return m;
    }));
  };

  const autoPopulateKnockout8 = useCallback(() => {
    const winners: string[] = knockout16Matches.map(m => {
      if (m.s1 === null || m.s2 === null) return '';
      if (m.s1 > m.s2) return m.t1;
      if (m.s1 < m.s2) return m.t2;
      // Penalty shootout
      if (m.p1 !== undefined && m.p2 !== undefined && m.p1 !== null && m.p2 !== null) {
        return m.p1 > m.p2 ? m.t1 : m.t2;
      }
      return m.t1; // Default
    });

    setKnockout8Matches(prev => prev.map((m, i) => {
      const winner1 = winners[i * 2] || '';
      const winner2 = winners[i * 2 + 1] || '';
      return { ...m, t1: winner1, t2: winner2 };
    }));
  }, [knockout16Matches]);

  const generateKnockoutFinals = useCallback(() => {
    const semiMatches: Match[] = Array.from({ length: 2 }, (_, i) => ({
      id: `semi-${i}`,
      t1: '',
      t2: '',
      group: 'Semi-Finals',
      s1: null,
      s2: null,
      field: 1,
      idx: i,
      time: calculateTime(startTime, i * matchDuration)
    }));
    const finalMatch: Match[] = [{
      id: `final-0`,
      t1: '',
      t2: '',
      group: 'Finals',
      s1: null,
      s2: null,
      field: 1,
      idx: 0,
      time: calculateTime(startTime, 2 * matchDuration)
    }];
    setKnockoutSemiMatches(semiMatches);
    setKnockoutFinalMatch(finalMatch);
  }, [startTime, matchDuration]);

  const updateSemiScore = (id: string, team: 1 | 2, val: string) => {
    setKnockoutSemiMatches(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, [team === 1 ? 's1' : 's2']: val === "" ? null : parseInt(val) };
      }
      return m;
    }));
  };

  const updateSemiTime = (id: string, val: string) => {
    setKnockoutSemiMatches(prev => prev.map(m => m.id === id ? { ...m, time: val } : m));
  };

  const updateSemiPenalty = (id: string, team: 1 | 2, val: string) => {
    setKnockoutSemiMatches(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, [team === 1 ? 'p1' : 'p2']: val === "" ? null : parseInt(val) };
      }
      return m;
    }));
  };

  const updateFinalScore = (id: string, team: 1 | 2, val: string) => {
    setKnockoutFinalMatch(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, [team === 1 ? 's1' : 's2']: val === "" ? null : parseInt(val) };
      }
      return m;
    }));
  };

  const updateFinalTime = (id: string, val: string) => {
    setKnockoutFinalMatch(prev => prev.map(m => m.id === id ? { ...m, time: val } : m));
  };

  const updateFinalPenalty = (id: string, team: 1 | 2, val: string) => {
    setKnockoutFinalMatch(prev => prev.map(m => {
      if (m.id === id) {
        return { ...m, [team === 1 ? 'p1' : 'p2']: val === "" ? null : parseInt(val) };
      }
      return m;
    }));
  };

  const setSemiTeam = (matchId: string, teamNum: 1 | 2, teamName: string) => {
    setKnockoutSemiMatches(prev => prev.map(m => {
      if (m.id === matchId) {
        return { ...m, [teamNum === 1 ? 't1' : 't2']: teamName };
      }
      return m;
    }));
  };

  const setFinalTeam = (matchId: string, teamNum: 1 | 2, teamName: string) => {
    setKnockoutFinalMatch(prev => prev.map(m => {
      if (m.id === matchId) {
        return { ...m, [teamNum === 1 ? 't1' : 't2']: teamName };
      }
      return m;
    }));
  };

  const autoPopulateFinals = useCallback(() => {
    const r8Winners: string[] = knockout8Matches.map(m => {
      if (m.s1 === null || m.s2 === null) return '';
      if (m.s1 > m.s2) return m.t1;
      if (m.s1 < m.s2) return m.t2;
      if (m.p1 !== undefined && m.p2 !== undefined && m.p1 !== null && m.p2 !== null) {
        return m.p1 > m.p2 ? m.t1 : m.t2;
      }
      return m.t1;
    });

    setKnockoutSemiMatches(prev => prev.map((m, i) => {
      // Winner Match 1 vs Winner Match 2
      // Winner Match 3 vs Winner Match 4
      const w1 = r8Winners[i * 2] || '';
      const w2 = r8Winners[i * 2 + 1] || '';
      return { ...m, t1: w1, t2: w2 };
    }));

    // For Finals, we might need a separate check or just run it again if semis are decided
    const semiWinners: string[] = knockoutSemiMatches.map(m => {
      if (m.s1 === null || m.s2 === null) return '';
      if (m.s1 > m.s2) return m.t1;
      if (m.s1 < m.s2) return m.t2;
      if (m.p1 !== undefined && m.p2 !== undefined && m.p1 !== null && m.p2 !== null) {
        return m.p1 > m.p2 ? m.t1 : m.t2;
      }
      return m.t1;
    });

    setKnockoutFinalMatch(prev => prev.map((m, i) => {
      return { ...m, t1: semiWinners[0] || '', t2: semiWinners[1] || '' };
    }));
  }, [knockout8Matches, knockoutSemiMatches]);

  const standings = useMemo(() => {
    const res: Record<string, TeamStats[]> = {};
    for (const g of groupLabels) {
      const slots = groupSlotCounts[g] || 3;
      let teams: string[] = [];
      for (let j = 0; j < slots; j++) {
        const team = groupAssignments[`${g}-${j}`];
        if (team) teams.push(team);
      }
      
      if (teams.length === 0) continue;

      let stats: Record<string, TeamStats> = teams.reduce((acc, n) => {
        acc[n] = { p: 0, pts: 0, gd: 0, name: n };
        return acc;
      }, {} as Record<string, TeamStats>);

      matches.filter(m => m.group === g).forEach(m => {
        if (m.s1 !== null && m.s2 !== null) {
          const t1 = resolveTeam(m, 1, matches);
          const t2 = resolveTeam(m, 2, matches);
          
          const isPlaceholder = (name: string) => name.includes('คู่ที่');
          if (isPlaceholder(t1) || isPlaceholder(t2)) return;

          if (!stats[t1]) stats[t1] = { p: 0, pts: 0, gd: 0, name: t1 };
          if (!stats[t2]) stats[t2] = { p: 0, pts: 0, gd: 0, name: t2 };

          stats[t1].p++;
          stats[t2].p++;
          stats[t1].gd += (m.s1 - m.s2);
          stats[t2].gd += (m.s2 - m.s1);
          if (m.s1 > m.s2) stats[t1].pts += 3;
          else if (m.s1 < m.s2) stats[t2].pts += 3;
          else {
            stats[t1].pts += 1;
            stats[t2].pts += 1;
          }
        }
      });

      res[g] = Object.values(stats).sort((a, b) => b.pts - a.pts || b.gd - a.gd);
    }
    return res;
  }, [groupLabels, groupSlotCounts, groupAssignments, matches]);

  const qualifiedTeamsWithGroup = useMemo(() => {
    const list: { name: string; group: string; rank: number }[] = [];
    Object.entries(standings).forEach(([group, groupStats]) => {
      if (groupStats[0]) list.push({ name: groupStats[0].name, group, rank: 1 });
      if (groupStats[1]) list.push({ name: groupStats[1].name, group, rank: 2 });
    });
    return list;
  }, [standings]);

  const availableKnockout16Teams = useMemo(() => {
    // Get names of all teams currently assigned in Round of 16
    const assignedTeams = new Set<string>();
    knockout16Matches.forEach(m => {
      if (m.t1) assignedTeams.add(m.t1);
      if (m.t2) assignedTeams.add(m.t2);
    });

    const rank1 = qualifiedTeamsWithGroup.filter(t => t.rank === 1 && !assignedTeams.has(t.name));
    const rank2 = qualifiedTeamsWithGroup.filter(t => t.rank === 2 && !assignedTeams.has(t.name));
    
    return { rank1, rank2 };
  }, [qualifiedTeamsWithGroup, knockout16Matches]);

  const availableKnockout8Winners = useMemo(() => {
    const winners = knockout16Matches
      .map(m => {
        if (m.s1 === null || m.s2 === null) return null;
        if (m.s1 > m.s2) return m.t1;
        if (m.s2 > m.s1) return m.t2;
        // Tie-breaker: Penalty
        if (m.p1 !== null && m.p2 !== null && m.p1 !== undefined && m.p2 !== undefined) {
          return m.p1 > m.p2 ? m.t1 : m.t2;
        }
        return m.t1; // Default to t1 on draw if no penalties
      })
      .filter((name): name is string => name !== null && name !== "");

    const assigned = new Set<string>();
    knockout8Matches.forEach(m => {
      if (m.t1) assigned.add(m.t1);
      if (m.t2) assigned.add(m.t2);
    });

    return winners.filter(name => !assigned.has(name));
  }, [knockout16Matches, knockout8Matches]);

  const teamRanks = useMemo(() => {
    const map: Record<string, number> = {};
    qualifiedTeamsWithGroup.forEach(t => {
      map[t.name] = t.rank;
    });
    return map;
  }, [qualifiedTeamsWithGroup]);

  if (isInitialLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center flex-col gap-4 p-6 text-center">
        {loadError === 'AUTH_RESTRICTED' ? (
          <div className="max-w-md w-full bg-slate-900 border border-white/10 rounded-2xl p-8 flex flex-col items-center">
            <div className="w-16 h-16 bg-amber-500/20 rounded-full flex items-center justify-center mb-6">
              <Settings className="w-8 h-8 text-amber-500 animate-pulse" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">เปิดใช้งานระบบบันทึกคลาวด์</h2>
            <p className="text-slate-400 mb-6 text-sm">
              กรุณาเปิดใช้งาน <b>Anonymous Authentication</b> ใน Firebase Console เพื่อให้ระบบบันทึกข้อมูลอัตโนมัติทำงานได้อย่างสมบูรณ์
            </p>
            <div className="flex flex-col w-full gap-3">
              <a 
                href={`https://console.firebase.google.com/project/${auth.app.options.projectId}/authentication/providers`}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold transition-all"
              >
                ไปที่ Firebase Console
              </a>
              <button 
                onClick={() => {
                  signInWithGoogle().then(() => window.location.reload());
                }}
                className="w-full px-6 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold border border-white/10 transition-all"
              >
                เข้าสู่ระบบด้วย Google แทน
              </button>
              <button 
                onClick={() => {
                  setLoadError(null);
                  // Load what's in local storage
                  const saved = localStorage.getItem('tournament_master_save');
                  if (saved) {
                    try {
                      const data = JSON.parse(saved);
                      if (data.activePage) setActivePage(data.activePage as Page);
                      if (data.appTitle) setAppTitle(data.appTitle);
                      if (data.teamNamesInput !== undefined) setTeamNamesInput(data.teamNamesInput);
                      if (data.numGroups) setNumGroups(data.numGroups);
                      if (data.matchDuration) setMatchDuration(data.matchDuration);
                      if (data.startTime) setStartTime(data.startTime);
                      if (data.groupAssignments) setGroupAssignments(data.groupAssignments);
                      if (data.groupSlotCounts) setGroupSlotCounts(data.groupSlotCounts);
                      if (data.matches) setMatches(data.matches);
                      if (data.boardViewMode) setBoardViewMode(data.boardViewMode);
                      if (data.teamLogos) setTeamLogos(data.teamLogos);
                      if (data.fontSettings) setFontSettings(data.fontSettings);
                      if (data.standingsFont) setStandingsFont(data.standingsFont);
                      if (data.boardDesign) setBoardDesign(data.boardDesign);
                      if (data.knockout16Matches) setKnockout16Matches(data.knockout16Matches);
                      if (data.knockout8Matches) setKnockout8Matches(data.knockout8Matches);
                      if (data.knockoutSemiMatches) setKnockoutSemiMatches(data.knockoutSemiMatches);
                      if (data.knockoutFinalMatch) setKnockoutFinalMatch(data.knockoutFinalMatch);
                      if (data.theme) setTheme(data.theme);
                    } catch (e) {
                      console.error("Local load failed", e);
                    }
                  }
                }}
                className="w-full px-6 py-3 text-slate-500 hover:text-slate-400 text-sm font-medium transition-all"
              >
                ข้ามไปก่อน (บันทึกเฉพาะในเครื่องนี้เท่านั้น)
              </button>
            </div>
          </div>
        ) : loadError ? (
          <>
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mb-4">
              <X className="w-8 h-8 text-red-500" />
            </div>
            <h2 className="text-xl font-bold text-white">เกิดข้อผิดพลาดในการโหลดข้อมูล</h2>
            <p className="text-slate-400 max-w-md">{loadError}</p>
            <button 
              onClick={() => window.location.reload()}
              className="mt-4 px-6 py-2 bg-primary text-white rounded-lg font-bold"
            >
              ลองใหม่อีกครั้ง
            </button>
          </>
        ) : (
          <>
            <Loader2 className="w-12 h-12 text-primary animate-spin" />
            <p className="text-slate-400 font-bold animate-pulse">กำลังโหลดข้อมูลล่าสุด...</p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 font-sans text-slate-100 overflow-x-hidden relative">
      {/* Saving Indicator */}
      <AnimatePresence>
        {isSaving && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 right-4 z-[100] flex items-center gap-2 bg-slate-900/80 backdrop-blur-md px-4 py-2 rounded-full border border-primary/20 shadow-lg pointer-events-none"
          >
            <Loader2 className="w-4 h-4 text-primary animate-spin" />
            <span className="text-xs font-bold text-primary italic">Auto Saving...</span>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="pb-20">
      <nav className="sticky top-0 z-50 glass-card border-b border-white/10 mb-8 no-print">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <Trophy className="w-5 h-5 text-slate-900" />
            </div>
            <span className="font-bold text-xl tracking-tighter uppercase whitespace-nowrap">
              Tournament<span className="text-primary">Master</span>
            </span>
          </div>
          <div className="flex gap-4 md:gap-8 overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
            {[
              { id: Page.SETUP, label: '1. จัดสาย', icon: Users },
              { id: Page.BOARD, label: '2. บอร์ดสาย', icon: LayoutDashboard },
              { id: Page.SCHEDULE, label: '3. ตารางแข่ง', icon: Calendar },
              { id: Page.STANDINGS, label: '4. สรุปคะแนน', icon: ClipboardList },
              { id: Page.KNOCKOUT_16, label: '5. รอบ 16 ทีม', icon: Trophy },
              { id: Page.KNOCKOUT_8, label: '6. รอบ 8 ทีม', icon: Trophy },
              { id: Page.KNOCKOUT_FINAL, label: '7. รอบชนะเลิศ', icon: Trophy },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                className={`nav-btn flex items-center gap-2 whitespace-nowrap text-xs md:text-sm font-medium ${activePage === item.id ? 'active' : ''}`}
              >
                <item.icon className="w-4 h-4 hidden sm:block" />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      <div className="max-w-[1600px] mx-auto px-4" ref={contentRef}>
        <AnimatePresence mode="wait">
          {activePage === Page.SETUP && (
            <motion.section
              key="setup"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="flex flex-col md:flex-row justify-between items-center gap-4 no-print border-b border-white/5 pb-6">
                <div className="text-left w-full md:w-auto">
                    <h2 className="text-xl font-bold text-primary uppercase tracking-widest flex items-center gap-2">
                        <Users className="w-5 h-5" /> ตั้งค่ากลุ่มและรายชื่อทีม
                    </h2>
                </div>
                <button 
                  onClick={() => window.print()}
                  className="w-full md:w-auto bg-white/5 border border-white/10 text-white px-6 py-2 rounded-xl text-xs font-bold hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ข้อมูลการตั้งค่า
                </button>
              </div>

              <div className="text-center mb-6">
                <input
                  type="text"
                  value={appTitle}
                  onChange={(e) => setAppTitle(e.target.value)}
                  className="text-2xl md:text-4xl font-bold neon-text text-center w-full bg-transparent border-none outline-none uppercase"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Config Side */}
                <div className="lg:col-span-4 space-y-6">
                  <div className="glass-card p-6 rounded-3xl space-y-4 shadow-lg">
                    <h3 className="text-lg font-bold text-primary uppercase tracking-widest flex items-center gap-2">
                      <LayoutDashboard className="w-5 h-5" /> ตั้งค่าการแข่งขัน
                    </h3>
                    <div>
                      <label className="text-slate-400 text-[10px] uppercase block mb-1">รายชื่อทีมทั้งหมด (หนึ่งทีมต่อบรรทัด)</label>
                      <textarea
                        value={teamNamesInput}
                        onChange={handleTeamNamesChange}
                        rows={6}
                        placeholder="พิมพ์ชื่อทีม..."
                        className="w-full bg-slate-900/50 p-3 rounded-xl border border-slate-800 focus:border-primary outline-none text-sm transition-colors"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-slate-400 text-[10px] uppercase block mb-1">จำนวนสาย</label>
                        <input
                          type="number"
                          value={numGroups}
                          onChange={(e) => setNumGroups(parseInt(e.target.value) || 0)}
                          min={1}
                          className="w-full bg-slate-900/50 p-3 rounded-lg border border-slate-800 text-white outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-slate-400 text-[10px] uppercase block mb-1">เวลาต่อคู่ (นาที)</label>
                        <input
                          type="number"
                          value={matchDuration}
                          onChange={(e) => setMatchDuration(parseInt(e.target.value) || 0)}
                          className="w-full bg-slate-900/50 p-3 rounded-lg border border-slate-800 text-white outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-slate-400 text-[10px] uppercase block mb-1">เวลาเริ่มแข่ง</label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full bg-slate-900/50 p-3 rounded-lg border border-slate-800 text-white outline-none text-center"
                      />
                    </div>
                    <div className="flex flex-col gap-3">
                      <button
                        onClick={generateTournament}
                        className="w-full bg-primary text-slate-900 font-bold py-4 rounded-xl hover:bg-primary-light active:scale-95 transition-all uppercase shadow-lg shadow-primary/20"
                      >
                        จัดตารางแข่งและแสดงผล →
                      </button>
                      
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <button
                          onClick={manualCloudSave}
                          className="bg-white/5 border border-white/10 text-white px-2 py-3 rounded-xl hover:bg-white/10 active:scale-95 transition-all text-[10px] font-bold uppercase flex flex-col items-center justify-center min-h-[64px]"
                        >
                          <Calendar className="w-4 h-4 mb-1 text-primary" />
                          บันทึกคลาวด์
                        </button>
                        <button
                          onClick={exportToJson}
                          className="bg-white/5 border border-white/10 text-white px-2 py-3 rounded-xl hover:bg-white/10 active:scale-95 transition-all text-[10px] font-bold uppercase flex flex-col items-center justify-center min-h-[64px]"
                        >
                          <ClipboardList className="w-4 h-4 mb-1 text-emerald-500" />
                          สำรองไฟล์
                        </button>
                        <label className="bg-white/5 border border-white/10 text-white px-2 py-3 rounded-xl hover:bg-white/10 active:scale-95 transition-all text-[10px] font-bold uppercase flex flex-col items-center justify-center cursor-pointer min-h-[64px]">
                          <Plus className="w-4 h-4 mb-1 text-blue-500" />
                          นำเข้าไฟล์
                          <input type="file" className="hidden" accept=".json" onChange={importFromJson} />
                        </label>
                      </div>

                      <button
                        onClick={resetTournament}
                        className="w-full bg-red-900/10 text-red-500/50 px-4 py-2 rounded-xl border border-red-500/10 hover:bg-red-900/20 hover:text-red-500 transition-all text-[10px] font-bold uppercase"
                      >
                        เริ่มใหม่
                      </button>
                    </div>
                    {lastSaved && (
                      <div className="text-center">
                        <p className="text-[10px] text-slate-500 font-bold italic animate-pulse">บันทึกล่าสุดเมื่อ: {lastSaved}</p>
                      </div>
                    )}
                  </div>

                  {/* Design Settings */}
                  <div className="glass-card p-6 rounded-3xl space-y-4 shadow-lg border-primary/10">
                    <h3 className="text-sm font-bold text-primary uppercase tracking-widest flex items-center gap-2">
                      <LayoutDashboard className="w-4 h-4" /> ปรับแต่งตัวอักษร
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <label className="text-slate-400 text-[10px] uppercase block mb-1">ฟอนต์หัวข้อ</label>
                        <select 
                          value={fontSettings.headerFont}
                          onChange={(e) => setFontSettings(prev => ({ ...prev, headerFont: e.target.value }))}
                          className="w-full bg-slate-900/50 p-2 rounded-lg border border-slate-800 text-xs text-white"
                        >
                          <option value="'Kanit', sans-serif">Kanit (มาตรฐาน)</option>
                          <option value="'Prompt', sans-serif">Prompt</option>
                          <option value="'Mitr', sans-serif">Mitr</option>
                          <option value="'Chakra Petch', sans-serif">Chakra Petch</option>
                          <option value="'Sarabun', sans-serif">Sarabun</option>
                          <option value="'Itim', cursive">Itim (น่ารัก)</option>
                          <option value="'Mali', cursive">Mali</option>
                          <option value="'Athiti', sans-serif">Athiti</option>
                          <option value="'Niramit', sans-serif">Niramit</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-slate-400 text-[10px] uppercase block mb-1">ฟอนต์เนื้อหา</label>
                        <select 
                          value={fontSettings.bodyFont}
                          onChange={(e) => setFontSettings(prev => ({ ...prev, bodyFont: e.target.value }))}
                          className="w-full bg-slate-900/50 p-2 rounded-lg border border-slate-800 text-xs text-white"
                        >
                          <option value="'Kanit', sans-serif">Kanit (มาตรฐาน)</option>
                          <option value="'Prompt', sans-serif">Prompt</option>
                          <option value="'Mitr', sans-serif">Mitr</option>
                          <option value="'Chakra Petch', sans-serif">Chakra Petch</option>
                          <option value="'Sarabun', sans-serif">Sarabun</option>
                          <option value="'Itim', cursive">Itim (น่ารัก)</option>
                          <option value="'Mali', cursive">Mali</option>
                          <option value="'Athiti', sans-serif">Athiti</option>
                          <option value="'Niramit', sans-serif">Niramit</option>
                        </select>
                      </div>
                      <div className="pt-2">
                        <label className="text-slate-400 text-[10px] uppercase block mb-2 font-black">ธีมสีของระบบ</label>
                        <div className="grid grid-cols-6 gap-2">
                          {[
                            { id: 'gold', color: '#D4AF37' },
                            { id: 'blue', color: '#3b82f6' },
                            { id: 'emerald', color: '#10b981' },
                            { id: 'red', color: '#ef4444' },
                            { id: 'purple', color: '#a855f7' },
                            { id: 'orange', color: '#f97316' },
                          ].map(t => (
                            <button
                              key={t.id}
                              onClick={() => setTheme(t.id)}
                              className={`w-full aspect-square rounded-full border-2 transition-all ${theme === t.id ? 'border-white scale-110 shadow-lg' : 'border-transparent opacity-50 hover:opacity-100'}`}
                              style={{ backgroundColor: t.color }}
                              title={t.id}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-slate-400 text-[10px] uppercase block mb-1">ขนาดหัวข้อ (px)</label>
                          <input 
                            type="number"
                            value={fontSettings.headerSize}
                            onChange={(e) => setFontSettings(prev => ({ ...prev, headerSize: parseInt(e.target.value) || 0 }))}
                            className="w-full bg-slate-900/50 p-2 rounded-lg border border-slate-800 text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="text-slate-400 text-[10px] uppercase block mb-1">ขนาดเนื้อหา (px)</label>
                          <input 
                            type="number"
                            value={fontSettings.bodySize}
                            onChange={(e) => setFontSettings(prev => ({ ...prev, bodySize: parseInt(e.target.value) || 0 }))}
                            className="w-full bg-slate-900/50 p-2 rounded-lg border border-slate-800 text-xs text-white"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="glass-card p-6 rounded-3xl shadow-lg">
                    <h4 className="text-xs font-bold text-slate-400 uppercase mb-3 flex justify-between items-center">
                      ทีมที่รอจัดสาย <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-full text-[10px]">{teamPool.length}</span>
                    </h4>
                    <div className="flex flex-wrap gap-2 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                      {teamPool.map((team) => (
                        <button
                          key={team}
                          onClick={() => setSelectedTeamName(selectedTeamName === team ? null : team)}
                          className={`team-pill px-3 py-2 rounded-lg text-[11px] font-medium ${
                            selectedTeamName === team ? 'selected' : ''
                          }`}
                        >
                          {team}
                        </button>
                      ))}
                      {teamPool.length === 0 && <p className="text-slate-600 text-xs italic">ไม่มีทีมรอคิว</p>}
                    </div>
                  </div>
                </div>

                {/* Manual Grouping Side */}
                <div className="lg:col-span-8 space-y-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 px-2">
                    <h3 className="text-lg font-bold text-primary uppercase tracking-widest flex items-center gap-2">
                       <Users className="w-5 h-5" /> ปรับแต่งโควตาและจัดสาย
                    </h3>
                    <div className="flex gap-2">
                      <button
                        onClick={autoDistribute}
                        className="text-[10px] bg-slate-800 text-slate-300 px-4 py-2 rounded-full border border-white/5 hover:bg-slate-700 transition-colors"
                      >
                        สุ่มทีมลงช่องว่าง
                      </button>
                      <button
                        onClick={clearAssignments}
                        className="text-[10px] bg-red-900/30 text-red-400 px-4 py-2 rounded-full border border-red-500/20 hover:bg-red-900/50 transition-colors"
                      >
                        ล้างชื่อทีมทั้งหมด
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {groupLabels.map((g) => {
                      const count = groupSlotCounts[g] || 3;
                      return (
                        <div key={g} className="glass-card p-4 rounded-2xl space-y-2 border-t border-white/5 relative shadow-md">
                          <div className="flex justify-between items-center mb-3">
                            <h5 className="text-xs font-bold text-primary uppercase tracking-widest">Group {g}</h5>
                            <div className="flex items-center gap-1">
                              <button onClick={() => changeSlotCount(g, -1)} className="w-6 h-6 bg-slate-800 text-white rounded flex items-center justify-center hover:bg-slate-700">
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-6 text-center text-[10px] font-bold text-slate-400">{count}</span>
                              <button onClick={() => changeSlotCount(g, 1)} className="w-6 h-6 bg-slate-800 text-white rounded flex items-center justify-center hover:bg-slate-700">
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            {Array.from({ length: count }).map((_, j) => {
                              const key = `${g}-${j}`;
                              const team = groupAssignments[key];
                              return (
                                <div
                                  key={key}
                                  onClick={() => handleSlotClick(key)}
                                  className="group-slot p-2 rounded-lg bg-black/30 flex items-center justify-between text-[11px] group relative"
                                >
                                  <div className="flex items-center gap-2">
                                    {team && (
                                      <label className="cursor-pointer">
                                        <input 
                                          type="file" 
                                          className="hidden" 
                                          accept="image/*" 
                                          onChange={(e) => handleLogoUpload(team, e)} 
                                        />
                                        {teamLogos[team] ? (
                                          <img src={teamLogos[team]} className="w-5 h-5 rounded object-cover border border-primary/30" alt="" />
                                        ) : (
                                          <div className="w-5 h-5 rounded bg-white/10 flex items-center justify-center text-[8px] text-slate-500">Logo</div>
                                        )}
                                      </label>
                                    )}
                                    <span className={team ? 'text-white font-bold' : 'text-slate-700 italic'}>
                                      {team || `${g}${j + 1}`}
                                    </span>
                                  </div>
                                  {team && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        unassignTeam(key);
                                      }}
                                      className="text-red-500 hover:text-red-400 px-1"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {activePage === Page.BOARD && (
            <motion.section
              key="board"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-8"
            >
              <div className="flex justify-end no-print">
                <button 
                  onClick={() => window.print()}
                  className="bg-primary text-black px-6 py-2 rounded-xl text-xs font-bold hover:bg-primary-light transition-all flex items-center gap-2 shadow-lg shadow-primary/20"
                >
                  <Printer className="w-4 h-4" /> พิมพ์บอร์ดสาย
                </button>
              </div>

              <div className="text-center space-y-4">
                <h2 className="text-3xl md:text-5xl font-black uppercase tracking-tighter" style={{ fontSize: 'var(--app-header-size)', color: 'var(--board-header-color)' }}>
                  {appTitle}
                </h2>
                <div className="h-1 w-24 mx-auto rounded-full" style={{ backgroundColor: 'var(--board-header-color)' }} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {groupLabels.map((g) => {
                  const slots = groupSlotCounts[g] || 3;
                  const teams: string[] = [];
                  for (let j = 0; j < slots; j++) {
                    const team = groupAssignments[`${g}-${j}`];
                    if (team) teams.push(team);
                  }

                  return (
                    <div key={g} className="glass-card rounded-[2rem] overflow-hidden shadow-2xl border-t-4 card-print group hover:shadow-primary/10 transition-all" style={{ borderTopColor: 'var(--board-header-color)' }}>
                      <div className="group-title-hero py-4 px-6">
                        <h3 className="text-2xl font-black italic uppercase tracking-widest flex items-center gap-2" style={{ color: 'var(--board-group-title-color)' }}>
                          <span style={{ color: 'var(--board-header-color)' }}>GROUP</span> {g}
                        </h3>
                      </div>
                      <div className="bg-slate-900/20">
                        {teams.length > 0 ? (
                          teams.map((t, idx) => (
                            <div key={idx} className={`flex items-center gap-4 p-4 ${idx !== teams.length - 1 ? 'border-b border-white/5' : ''}`}>
                              {boardViewMode === 'name' ? (
                                <>
                                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0" style={{ backgroundColor: `${boardDesign.headerColor}20`, color: boardDesign.headerColor }}>
                                    {idx + 1}
                                  </div>
                                  <div className="font-bold tracking-tight break-words leading-tight" style={{ color: 'var(--board-team-name-color)', fontSize: 'var(--board-team-name-size)', fontFamily: 'var(--board-team-name-font)' }}>
                                    {t}
                                  </div>
                                </>
                              ) : (
                                <div className="w-full flex flex-col items-center gap-2 py-4">
                                  {teamLogos[t] ? (
                                    <div 
                                      className="rounded-2xl overflow-hidden border-2 shadow-xl" 
                                      style={{ 
                                        width: `${boardDesign.logoSize}px`, 
                                        height: `${boardDesign.logoSize}px`,
                                        borderColor: `${boardDesign.headerColor}40`,
                                        boxShadow: `0 10px 25px -5px ${boardDesign.headerColor}20`
                                      }}
                                    >
                                      <img src={teamLogos[t]} alt={t} className="w-full h-full object-cover" />
                                    </div>
                                  ) : (
                                    <div 
                                      className="rounded-2xl bg-white/5 border-2 border-dashed border-white/10 flex flex-col items-center justify-center text-slate-600"
                                      style={{ 
                                        width: `${boardDesign.logoSize}px`, 
                                        height: `${boardDesign.logoSize}px`
                                      }}
                                    >
                                      <Trophy className="w-8 h-8 mb-1 opacity-20" />
                                      <span className="text-[10px] uppercase font-bold opacity-30">No Logo</span>
                                    </div>
                                  )}
                                  {boardDesign.showNameInLogoMode && (
                                    <div className="font-black tracking-tighter uppercase" style={{ color: 'var(--board-header-color)', fontSize: 'var(--board-team-name-size)', fontFamily: 'var(--board-team-name-font)' }}>{t}</div>
                                  )}
                                </div>
                              )}
                            </div>
                          ))
                        ) : (
                          <div className="p-8 text-center text-slate-600 italic text-sm">ยังไม่มีทีมในสายนี้</div>
                        )}
                      </div>
                      <div className="p-3 bg-black/40 text-[10px] text-center text-slate-500 uppercase tracking-widest font-medium">
                        Tournament Master System
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="no-print text-center pt-8 pb-12">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 bg-white/5 border border-white/10 text-white px-8 py-3 rounded-full hover:bg-white/10 transition active:scale-95"
                >
                  <Printer className="w-5 h-5" /> พิมพ์ใบสายการแข่งขัน
                </button>
              </div>

              {/* Toggleable Bottom Settings Bar */}
              <div className="fixed bottom-0 left-0 w-full z-50 no-print">
                <div className="flex justify-center">
                   <button 
                    onClick={() => setIsBoardSettingsOpen(!isBoardSettingsOpen)}
                    className="bg-primary text-black px-6 py-2 rounded-t-2xl font-bold text-xs flex items-center gap-2 shadow-[0_-4px_20px_rgba(0,0,0,0.5)] transition-transform hover:-translate-y-1"
                   >
                     <Settings className={`w-4 h-4 ${isBoardSettingsOpen ? 'animate-spin-slow' : ''}`} />
                     {isBoardSettingsOpen ? 'ปิดตั้งค่า' : 'เปิดตั้งค่าการแสดงผล'}
                     {isBoardSettingsOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                   </button>
                </div>
                <AnimatePresence>
                  {isBoardSettingsOpen && (
                    <motion.div 
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      exit={{ y: "100%" }}
                      transition={{ type: "spring", damping: 20, stiffness: 100 }}
                      className="glass-card border-t border-white/10 bg-black/90 backdrop-blur-xl px-6 py-8 shadow-[0_-10px_50px_rgba(0,0,0,0.8)]"
                    >
                      <div className="max-w-7xl mx-auto">
                        <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-6 gap-6 items-end">
                          <div className="col-span-1 lg:col-span-1">
                            <label className="text-slate-400 text-[10px] uppercase font-bold block mb-2">รูปแบบการโชว์</label>
                            <div className="flex gap-2 bg-white/5 p-1 rounded-xl border border-white/10">
                              <button 
                                onClick={() => setBoardViewMode('name')}
                                className={`flex-1 py-2 rounded-lg text-[10px] font-bold transition-all ${boardViewMode === 'name' ? 'bg-primary text-black' : 'text-slate-400 hover:text-white'}`}
                              >
                                ชื่อทีม
                              </button>
                              <button 
                                onClick={() => setBoardViewMode('logo')}
                                className={`flex-1 py-2 rounded-lg text-[10px] font-bold transition-all ${boardViewMode === 'logo' ? 'bg-primary text-black' : 'text-slate-400 hover:text-white'}`}
                              >
                                โลโก้
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="text-slate-400 text-[10px] uppercase font-bold block mb-2">สีข้อความ</label>
                            <div className="grid grid-cols-3 gap-2">
                              <div className="text-center">
                                <input type="color" value={boardDesign.headerColor} onChange={(e) => setBoardDesign(prev => ({ ...prev, headerColor: e.target.value }))} className="w-full h-8 bg-transparent cursor-pointer rounded ring-1 ring-white/10" />
                                <span className="text-[8px] text-slate-500 uppercase mt-1 block">หัวข้อ</span>
                              </div>
                              <div className="text-center">
                                <input type="color" value={boardDesign.groupTitleColor} onChange={(e) => setBoardDesign(prev => ({ ...prev, groupTitleColor: e.target.value }))} className="w-full h-8 bg-transparent cursor-pointer rounded ring-1 ring-white/10" />
                                <span className="text-[8px] text-slate-500 uppercase mt-1 block">สาย</span>
                              </div>
                              <div className="text-center">
                                <input type="color" value={boardDesign.teamNameColor} onChange={(e) => setBoardDesign(prev => ({ ...prev, teamNameColor: e.target.value }))} className="w-full h-8 bg-transparent cursor-pointer rounded ring-1 ring-white/10" />
                                <span className="text-[8px] text-slate-500 uppercase mt-1 block">ทีม</span>
                              </div>
                            </div>
                          </div>

                          <div>
                            <label className="text-slate-400 text-[10px] uppercase font-bold block mb-2">ฟอนต์ชื่อทีม</label>
                            <select 
                              value={boardDesign.teamNameFont}
                              onChange={(e) => setBoardDesign(prev => ({ ...prev, teamNameFont: e.target.value }))}
                              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-primary"
                            >
                              <option value="'Kanit', sans-serif">Kanit</option>
                              <option value="'Prompt', sans-serif">Prompt</option>
                              <option value="'Mitr', sans-serif">Mitr</option>
                              <option value="'Chakra Petch', sans-serif">Chakra Petch</option>
                              <option value="'Sarabun', sans-serif">Sarabun</option>
                              <option value="'Itim', cursive">Itim</option>
                              <option value="'Mali', cursive">Mali</option>
                              <option value="'Athiti', sans-serif">Athiti</option>
                              <option value="'Niramit', sans-serif">Niramit</option>
                            </select>
                          </div>
                          
                          <div>
                            <label className="text-slate-400 text-[10px] uppercase font-bold block mb-2">ธีมระบบ</label>
                            <div className="flex gap-1.5 flex-wrap">
                                {[
                                    { id: 'gold', color: '#D4AF37' },
                                    { id: 'blue', color: '#3b82f6' },
                                    { id: 'emerald', color: '#10b981' },
                                    { id: 'red', color: '#ef4444' },
                                    { id: 'purple', color: '#a855f7' },
                                    { id: 'orange', color: '#f97316' },
                                ].map(t => (
                                    <button
                                        key={t.id}
                                        onClick={() => setTheme(t.id)}
                                        className={`w-6 h-6 rounded-full border transition-all ${theme === t.id ? 'border-white scale-110 shadow-md' : 'border-transparent opacity-50 hover:opacity-100'}`}
                                        style={{ backgroundColor: t.color }}
                                        title={t.id}
                                    />
                                ))}
                            </div>
                          </div>

                          <div>
                            <label className="text-slate-400 text-[10px] uppercase font-bold block mb-2">ขนาด (px)</label>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <span className="text-[8px] text-slate-500 uppercase mb-1 block">ชื่อทีม</span>
                                <input type="number" value={boardDesign.teamNameSize} onChange={(e) => setBoardDesign(prev => ({ ...prev, teamNameSize: parseInt(e.target.value) || 0 }))} className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-2 text-xs text-white" />
                              </div>
                              <div>
                                <span className="text-[8px] text-slate-500 uppercase mb-1 block">โลโก้</span>
                                <input type="number" value={boardDesign.logoSize} onChange={(e) => setBoardDesign(prev => ({ ...prev, logoSize: parseInt(e.target.value) || 0 }))} className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-2 text-xs text-white" />
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pb-2">
                            <input 
                              type="checkbox" 
                              id="showNameToggleBottom"
                              checked={boardDesign.showNameInLogoMode}
                              onChange={(e) => setBoardDesign(prev => ({ ...prev, showNameInLogoMode: e.target.checked }))}
                              className="w-4 h-4 accent-primary rounded"
                            />
                            <label htmlFor="showNameToggleBottom" className="text-slate-400 text-[10px] uppercase font-bold cursor-pointer">แสดงชื่อทีมในโหมดโลโก้</label>
                          </div>

                          <div className="flex justify-end">
                            <button 
                              onClick={() => setBoardDesign({
                                headerColor: '#D4AF37',
                                groupTitleColor: '#ffffff',
                                teamNameColor: '#ffffff',
                                teamNameSize: 24,
                                teamNameFont: 'Kanit, sans-serif',
                                showNameInLogoMode: false,
                                logoSize: 120,
                              })}
                              className="text-[10px] text-slate-500 hover:text-white uppercase font-bold transition-colors"
                            >
                              รีเซ็ตการตั้งค่า
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.section>
          )}

          {activePage === Page.SCHEDULE && (
            <motion.section
              key="schedule"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-12"
            >
              <div className="flex justify-end no-print">
                <button 
                  onClick={() => window.print()}
                  className="bg-primary text-black px-6 py-2 rounded-xl text-xs font-bold hover:bg-primary-light transition-all flex items-center gap-2 shadow-lg shadow-primary/20"
                >
                  <Printer className="w-4 h-4" /> พิมพ์ตารางแข่ง
                </button>
              </div>

              {[1].map((field) => {
                const fieldMatches = resolvedMatches.filter(m => m.field === field);
                if (fieldMatches.length === 0) return null;
                return (
                  <div key={field} className="print-section">
                    <div className={`px-6 py-2 ${field === 1 ? 'bg-primary' : 'bg-blue-500'} text-slate-900 font-black rounded-full uppercase w-max mb-4 shadow-lg`}>
                      สนามที่ {field}
                    </div>
                    <div className="glass-card rounded-3xl overflow-hidden card-print bg-slate-900/40">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-900/80 text-slate-500 uppercase text-[10px] font-bold">
                            <tr>
                              <th className="p-4 w-16 text-center">คู่</th>
                              <th className="p-4 w-28 text-center">เวลา</th>
                              <th className="p-4 text-center">การแข่งขัน</th>
                              <th className="p-4 w-24 text-center">สาย</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {fieldMatches.map((m, i) => (
                              <tr key={m.id} className="hover:bg-white/5 transition-colors">
                                <td className="p-4 text-center font-bold text-slate-600">{i + 1}</td>
                                <td className="p-4 text-center font-black">
                                  <div className="flex items-center justify-center gap-1">
                                    <input
                                      type="text"
                                      value={m.time}
                                      onChange={(e) => updateMatchTime(m.id, e.target.value)}
                                      className="bg-transparent border-none text-center font-black w-20 outline-none focus:text-primary"
                                    />
                                    <span className="print:hidden">น.</span>
                                    <span className="hidden print:inline">{m.time} น.</span>
                                  </div>
                                </td>
                                <td className="p-4 w-full">
                                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 md:gap-8">
                                    <span className="text-right font-bold text-sm md:text-lg text-white break-words leading-tight">
                                      {m.t1Resolved}
                                    </span>
                                    <div className="flex flex-col items-center gap-1 shrink-0">
                                      <div className="flex items-center gap-2 print:hidden">
                                        <input
                                          type="number"
                                          value={m.s1 === null ? '' : m.s1}
                                          onChange={(e) => updateScore(m.id, 1, e.target.value)}
                                          className="w-10 h-10 sm:w-12 sm:h-12 bg-black/40 border border-slate-700 rounded-lg text-center font-bold text-xl text-primary outline-none focus:border-primary"
                                        />
                                        <span className="text-[10px] font-black text-slate-500 uppercase italic">VS</span>
                                        <input
                                          type="number"
                                          value={m.s2 === null ? '' : m.s2}
                                          onChange={(e) => updateScore(m.id, 2, e.target.value)}
                                          className="w-10 h-10 sm:w-12 sm:h-12 bg-black/40 border border-slate-700 rounded-lg text-center font-bold text-xl text-primary outline-none focus:border-primary"
                                        />
                                      </div>
                                      {m.s1 !== null && m.s2 !== null && m.s1 === m.s2 && (
                                        <div className="flex items-center gap-1.5 mt-1 print:hidden">
                                          <input
                                            type="number"
                                            value={m.p1 === null || m.p1 === undefined ? '' : m.p1}
                                            onChange={(e) => updatePenalty(m.id, 1, e.target.value)}
                                            placeholder="P"
                                            className="w-7 h-7 bg-primary/10 border border-primary/30 rounded text-center font-bold text-[10px] text-primary outline-none focus:border-primary"
                                          />
                                          <span className="text-[7px] font-black text-slate-500 uppercase tracking-tighter">Penalty</span>
                                          <input
                                            type="number"
                                            value={m.p2 === null || m.p2 === undefined ? '' : m.p2}
                                            onChange={(e) => updatePenalty(m.id, 2, e.target.value)}
                                            placeholder="P"
                                            className="w-7 h-7 bg-primary/10 border border-primary/30 rounded text-center font-bold text-[10px] text-primary outline-none focus:border-primary"
                                          />
                                        </div>
                                      )}
                                      <div className="hidden no-print-flex print:flex flex-col items-center">
                                        <div className="flex items-center gap-1">
                                          <span className="w-10 text-center font-black text-2xl">{m.s1 ?? '-'}</span>
                                          <span className="text-sm font-bold text-slate-500">/</span>
                                          <span className="w-10 text-center font-black text-2xl">{m.s2 ?? '-'}</span>
                                        </div>
                                        {m.s1 !== null && m.s2 !== null && m.s1 === m.s2 && m.p1 !== undefined && m.p2 !== undefined && m.p1 !== null && m.p2 !== null && (
                                          <div className="text-sm font-bold text-primary italic">
                                            ({m.p1}) - ({m.p2})
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    <span className="text-left font-bold text-sm md:text-lg text-white break-words leading-tight">
                                      {m.t2Resolved}
                                    </span>
                                  </div>
                                </td>
                                <td className="p-4 text-center">
                                  <span className="bg-white/5 px-2 py-1 rounded-full text-xs font-bold border border-white/5">
                                    {m.group}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })}
              {matches.length === 0 && (
                <div className="text-center py-20 bg-slate-900/20 rounded-[3rem] border border-dashed border-slate-800">
                  <p className="text-slate-500 italic">กรุณาจัดสายและกด "จัดตารางแข่ง" ในหน้าแรก</p>
                </div>
              )}
            </motion.section>
          )}

          {activePage === Page.STANDINGS && (
            <motion.section
              key="standings"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              <div className="flex flex-col md:flex-row justify-between items-end gap-4 no-print">
                <div className="space-y-4 w-full md:w-auto">
                    <h3 className="text-lg font-bold text-primary uppercase flex items-center gap-2">
                        <ClipboardList className="w-5 h-5" /> สรุปตารางคะแนน
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        <button 
                            onClick={() => setStandingsFilter([])}
                            className={`px-3 py-1 rounded-full text-[10px] font-bold border transition-all ${standingsFilter.length === 0 ? 'bg-primary text-black border-primary' : 'bg-white/5 text-slate-400 border-white/10'}`}
                        >
                            ทั้งหมด (โชว์ทีละ 2)
                        </button>
                        {groupLabels.map(g => (
                            <button 
                                key={g}
                                onClick={() => {
                                    if (standingsFilter.includes(g)) {
                                        setStandingsFilter(prev => prev.filter(item => item !== g));
                                    } else {
                                        setStandingsFilter(prev => [...prev, g]);
                                    }
                                }}
                                className={`px-3 py-1 rounded-full text-[10px] font-bold border transition-all ${standingsFilter.includes(g) ? 'bg-primary text-black border-primary' : 'bg-white/5 text-slate-400 border-white/10'}`}
                            >
                                สาย {g}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex items-center gap-3 bg-white/5 p-3 rounded-2xl border border-white/10 w-full md:w-auto">
                    <div>
                        <label className="text-[9px] text-slate-500 uppercase block mb-1">ฟอนต์ตาราง</label>
                        <select 
                            value={standingsFont}
                            onChange={(e) => setStandingsFont(e.target.value)}
                            className="bg-black/40 border border-white/10 rounded px-2 py-1 text-[10px] text-white outline-none focus:border-primary"
                        >
                            <option value="'Kanit', sans-serif">Kanit</option>
                            <option value="'Prompt', sans-serif">Prompt</option>
                            <option value="'Mitr', sans-serif">Mitr</option>
                            <option value="'Chakra Petch', sans-serif">Chakra Petch</option>
                            <option value="'Sarabun', sans-serif">Sarabun</option>
                            <option value="'Itim', cursive">Itim</option>
                            <option value="'Mali', cursive">Mali</option>
                            <option value="'Athiti', sans-serif">Athiti</option>
                            <option value="'Niramit', sans-serif">Niramit</option>
                        </select>
                    </div>
                    <button 
                        onClick={() => window.print()}
                        className="bg-primary text-black px-4 py-2 rounded-xl text-xs font-bold hover:bg-primary-light active:scale-95 transition-all flex items-center gap-2"
                    >
                        <Printer className="w-3 h-3" /> พิมพ์
                    </button>
                </div>
              </div>

              <div id="standingsContainer" className="grid grid-cols-1 md:grid-cols-2 gap-8" style={{ fontFamily: 'var(--app-standings-font)' }}>
                {(Object.entries(standings) as [string, TeamStats[]][])
                    .filter(([group]) => standingsFilter.length === 0 || standingsFilter.includes(group))
                    .slice(0, standingsFilter.length === 0 ? 2 : undefined) // Show only 2 if no specific filter
                    .map(([group, teamList]) => (
                  <div key={group} className="glass-card p-6 rounded-3xl border-t-4 border-primary shadow-xl hover:shadow-primary/5 transition-all print-section">
                    <h4 className="font-bold text-primary mb-4 uppercase flex items-center justify-between">
                      <span className="text-xl">สาย {group}</span>
                      <span className="text-[10px] text-slate-500 font-normal">Table Standing</span>
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                      <thead className="bg-slate-900/80 text-slate-500 uppercase text-[10px] font-bold">
                            <tr>
                              <th className="p-4 w-12 text-center">อันดับ</th>
                              <th className="p-4 text-left font-medium">ทีม</th>
                              <th className="p-4 text-center font-medium">แข่ง</th>
                              <th className="p-4 text-center font-medium">+/-</th>
                              <th className="p-4 text-center font-bold text-primary">แต้ม</th>
                            </tr>
                          </thead>
                          <tbody>
                            {teamList.map((team, idx) => (
                              <tr key={team.name} className={`hover:bg-white/5 transition-colors ${idx < 2 ? 'bg-green-500/10' : idx === 2 ? 'bg-red-500/10' : ''}`}>
                                <td className={`p-4 text-center font-black italic text-base ${idx < 2 ? 'text-green-400' : idx === 2 ? 'text-red-400' : 'text-slate-500'}`}>
                                  {idx + 1}
                                </td>
                                <td className="p-4 font-bold text-white text-base">
                                  <div className="flex items-center gap-2">
                                    {teamLogos[team.name] && <img src={teamLogos[team.name]} className="w-6 h-6 rounded object-cover shrink-0" alt="" />}
                                    <span className="break-words leading-tight">{team.name}</span>
                                  </div>
                                </td>
                                <td className="p-4 text-center text-slate-400 text-sm font-medium">{team.p}</td>
                                <td className="p-4 text-center text-slate-400 text-sm font-medium">{team.gd > 0 ? `+${team.gd}` : team.gd}</td>
                                <td className="p-4 text-center font-black text-primary text-lg">{team.pts}</td>
                              </tr>
                            ))}
                          </tbody>
                      </table>
                    </div>
                  </div>
                ))}
                {Object.keys(standings).length === 0 && (
                  <div className="col-span-full text-center py-20 bg-slate-900/20 rounded-[3rem] border border-dashed border-slate-800">
                    <p className="text-slate-500 italic">กรุณาใส่รายชื่อทีมและจัดสาย</p>
                  </div>
                )}
              </div>
              
              {standingsFilter.length === 0 && Object.keys(standings).length > 2 && (
                <div className="text-center no-print">
                    <p className="text-[10px] text-slate-600 uppercase font-bold mb-4">คลิกเลือกสายด้านบนเพื่อดูข้อมูลเพิ่มเติม</p>
                </div>
              )}

              <div className="mt-12 p-6 rounded-2xl bg-white/5 border border-white/10 max-w-2xl mx-auto text-center print:border-slate-200">
                <div className="inline-flex items-center gap-2 text-primary font-bold uppercase tracking-widest text-sm mb-2">
                  <ClipboardList className="w-4 h-4" /> หมายเหตุการเข้ารอบ
                </div>
                <p className="text-slate-300 font-medium text-lg leading-relaxed">
                  อันดับที่ <span className="text-green-400 font-black">1</span> และ อันดับที่ <span className="text-green-400 font-black">2</span> ของแต่ละสาย (แถบสีเขียว) <br className="hidden md:block" />
                  จะได้สิทธิ์เข้ารอบต่อไปของการแข่งขัน
                </p>
              </div>
            </motion.section>
          )}

          {activePage === Page.KNOCKOUT_16 && (
            <motion.section
              key="knockout16"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-8"
            >
              <div className="flex flex-col md:flex-row justify-between items-center gap-4 no-print border-b border-white/5 pb-6">
                <div className="text-left w-full md:w-auto">
                    <h2 className="text-xl font-bold text-primary uppercase tracking-widest flex items-center gap-2">
                        <Trophy className="w-5 h-5" /> รอบ 16 ทีมสุดท้าย
                    </h2>
                </div>
                <div className="flex flex-wrap gap-2 w-full md:w-auto justify-center md:justify-end">
                    <button 
                      onClick={() => setIsKnockoutTeamsListOpen(!isKnockoutTeamsListOpen)}
                      className={`flex-1 md:flex-none border border-white/10 px-6 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${isKnockoutTeamsListOpen ? 'bg-white/20 text-white' : 'bg-white/5 text-slate-400'}`}
                    >
                      <Users className="w-4 h-4" /> {isKnockoutTeamsListOpen ? 'ซ่อนรายชื่อทีม' : 'โชว์รายชื่อทีมเข้ารอบ'}
                    </button>
                    <button 
                      onClick={generateKnockout16}
                      className="flex-1 md:flex-none bg-blue-600 text-white px-6 py-2 rounded-xl text-xs font-bold hover:bg-blue-500 transition-all flex items-center justify-center gap-2"
                    >
                      รีเซ็ตตารางประกบคู่
                    </button>
                    <button 
                      onClick={() => window.print()}
                      className="flex-1 md:flex-none bg-primary text-black px-6 py-2 rounded-xl text-xs font-bold hover:bg-primary-light transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
                    >
                      <Printer className="w-4 h-4" /> พิมพ์รอบ 16 ทีม
                    </button>
                </div>
              </div>

              <div className="flex flex-col lg:flex-row gap-8 items-start">
                {/* Available Teams Side (Toggleable) */}
                <AnimatePresence>
                  {isKnockoutTeamsListOpen && (
                    <motion.div 
                      initial={{ width: 0, opacity: 0 }}
                      animate={{ width: 350, opacity: 1 }}
                      exit={{ width: 0, opacity: 0 }}
                      className="no-print shrink-0"
                    >
                       <div className="glass-card p-6 rounded-3xl shadow-lg border-primary/20 sticky top-24">
                          <div className="flex justify-between items-center mb-6">
                            <h3 className="text-sm font-bold text-primary uppercase tracking-widest flex items-center gap-2">
                              <Users className="w-4 h-4" /> ทีมที่ยังไม่ถูกจัดวาง
                            </h3>
                          </div>

                          <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-2 custom-scrollbar">
                            {/* Rank 1 Selection */}
                            <div className="space-y-3">
                              <div className="flex items-center gap-2 px-1">
                                <div className="w-2 h-2 rounded-full bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.5)]" />
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">อันดับ 1 ของสาย</span>
                              </div>
                              <div className="space-y-2">
                                {availableKnockout16Teams.rank1.length > 0 ? (
                                    availableKnockout16Teams.rank1.map((team, idx) => (
                                        <button
                                            key={`rank1-${team.name}-${idx}`}
                                            onClick={() => setSelectedTeamName(selectedTeamName === team.name ? null : team.name)}
                                            className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left ${
                                                selectedTeamName === team.name 
                                                ? 'bg-primary border-primary text-black' 
                                                : 'bg-white/5 border-white/10 text-white hover:bg-white/10'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="font-bold text-sm text-green-400">{team.name}</div>
                                            </div>
                                            <div className="text-[10px] font-black uppercase opacity-60">สาย {team.group}</div>
                                        </button>
                                    ))
                                ) : (
                                    <p className="text-slate-600 text-[10px] italic text-center py-2">จัดวางครบแล้ว/ไม่มีข้อมูล</p>
                                )}
                              </div>
                            </div>

                            {/* Rank 2 Selection */}
                            <div className="space-y-3">
                              <div className="flex items-center gap-2 px-1">
                                <div className="w-2 h-2 rounded-full bg-red-400 shadow-[0_0_8px_rgba(239,68,68,0.5)]" />
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">อันดับ 2 ของสาย</span>
                              </div>
                              <div className="space-y-2">
                                {availableKnockout16Teams.rank2.length > 0 ? (
                                    availableKnockout16Teams.rank2.map((team, idx) => (
                                        <button
                                            key={`rank2-${team.name}-${idx}`}
                                            onClick={() => setSelectedTeamName(selectedTeamName === team.name ? null : team.name)}
                                            className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left ${
                                                selectedTeamName === team.name 
                                                ? 'bg-primary border-primary text-black' 
                                                : 'bg-white/5 border-white/10 text-white hover:bg-white/10'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="font-bold text-sm text-red-400">{team.name}</div>
                                            </div>
                                            <div className="text-[10px] font-black uppercase opacity-60">สาย {team.group}</div>
                                        </button>
                                    ))
                                ) : (
                                    <p className="text-slate-600 text-[10px] italic text-center py-2">จัดวางครบแล้ว/ไม่มีข้อมูล</p>
                                )}
                              </div>
                            </div>
                          </div>

                          {selectedTeamName && (
                            <div className="mt-4 p-3 bg-primary/10 rounded-xl border border-primary/20 text-center animate-pulse">
                                <p className="text-[10px] text-primary font-bold uppercase">เลือกช่องที่ต้องการวางทีม: {selectedTeamName}</p>
                            </div>
                          )}
                       </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Match Cards Side - Vertical List */}
                <div className="flex-1 space-y-6 w-full">
                    <div className="flex flex-col gap-6">
                        {knockout16Matches.map((m, i) => (
                        <MatchCard 
                          match={m} 
                          onUpdateScore={updateKnockoutScore} 
                          onUpdatePenalty={updateKnockoutPenalty}
                          onUpdateTime={updateKnockoutTime}
                          onSetTeam={setKnockoutTeam}
                          teamLogos={teamLogos}
                          teamRanks={teamRanks}
                          selectedTeamName={selectedTeamName}
                          setSelectedTeamName={setSelectedTeamName}
                          key={m.id}
                        />
                        ))}
                    </div>
                    {knockout16Matches.length === 0 && (
                        <div className="text-center py-20 bg-slate-900/20 rounded-[3rem] border border-dashed border-slate-800">
                           <p className="text-slate-500 italic mb-4">ยังไม่มีตารางรอบ 16 ทีม</p>
                           <button onClick={generateKnockout16} className="bg-primary text-black px-6 py-2 rounded-xl text-xs font-bold">สร้างตารางรอบ 16 ทีม</button>
                        </div>
                    )}
                </div>
              </div>
            </motion.section>
          )}

          {activePage === Page.KNOCKOUT_8 && (
            <motion.section
              key="knockout8"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-8"
            >
              <div className="flex flex-col md:flex-row justify-between items-center gap-4 no-print border-b border-white/5 pb-6">
                <div className="text-left w-full md:w-auto">
                    <h2 className="text-xl font-bold text-primary uppercase tracking-widest flex items-center gap-2">
                        <Trophy className="w-5 h-5" /> รอบ 8 ทีมสุดท้าย (Quarter-Finals)
                    </h2>
                </div>
                <div className="flex flex-wrap gap-2 w-full md:w-auto justify-center md:justify-end">
                    <button 
                      onClick={() => setIsKnockoutTeamsListOpen(!isKnockoutTeamsListOpen)}
                      className={`flex-1 md:flex-none px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${isKnockoutTeamsListOpen ? 'bg-primary text-black' : 'bg-white/5 text-white border border-white/10'}`}
                    >
                      <Users className="w-4 h-4" /> {isKnockoutTeamsListOpen ? 'ปิดรายชื่อ' : 'เปิดรายชื่อ'}
                    </button>
                    <button 
                      onClick={autoPopulateKnockout8}
                      className="flex-1 md:flex-none bg-green-600 text-white px-6 py-2 rounded-xl text-xs font-bold hover:bg-green-500 transition-all flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" /> ดึงผู้ชนะจากรอบ 16 ทีม
                    </button>
                    <button 
                      onClick={generateKnockout8}
                      className="flex-1 md:flex-none bg-blue-600 text-white px-6 py-2 rounded-xl text-xs font-bold hover:bg-blue-500 transition-all flex items-center justify-center gap-2"
                    >
                      รีเซ็ตตารางประกบคู่
                    </button>
                    <button 
                      onClick={() => window.print()}
                      className="flex-1 md:flex-none bg-primary text-black px-6 py-2 rounded-xl text-xs font-bold hover:bg-primary-light transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
                    >
                      <Printer className="w-4 h-4" /> พิมพ์รอบ 8 ทีม
                    </button>
                </div>
              </div>

              <div className="flex flex-col lg:flex-row gap-8 items-start">
                {/* Available Teams Side (Toggleable) - Reuse logic but can be hidden or shown if manual selection is needed */}
                <AnimatePresence>
                  {isKnockoutTeamsListOpen && (
                    <motion.div 
                      initial={{ width: 0, opacity: 0 }}
                      animate={{ width: 350, opacity: 1 }}
                      exit={{ width: 0, opacity: 0 }}
                      className="no-print shrink-0"
                    >
                       <div className="glass-card p-6 rounded-3xl shadow-lg border-primary/20 sticky top-24">
                          <h3 className="text-sm font-bold text-primary uppercase tracking-widest flex items-center gap-2 mb-4">
                            <Users className="w-4 h-4" /> ผู้ชนะรอบ 16 ทีม
                          </h3>
                          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                            {availableKnockout8Winners.length > 0 ? (
                                availableKnockout8Winners.map((teamName, idx) => (
                                    <button
                                        key={`winner-8-${teamName}-${idx}`}
                                        onClick={() => setSelectedTeamName(selectedTeamName === teamName ? null : teamName)}
                                        className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left ${
                                            selectedTeamName === teamName 
                                            ? 'bg-primary border-primary text-black' 
                                            : 'bg-white/5 border-white/10 text-white hover:bg-white/10'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="font-bold text-sm">{teamName}</div>
                                        </div>
                                        {teamRanks[teamName] && (
                                          <div className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${teamRanks[teamName] === 1 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                                            อันดับ {teamRanks[teamName]}
                                          </div>
                                        )}
                                    </button>
                                ))
                            ) : (
                                <p className="text-slate-500 text-xs italic text-center py-8">กรอกผลการแข่งขันรอบ 16 ทีมเพื่อดูรายชื่อผู้ชนะ</p>
                            )}
                          </div>
                          {selectedTeamName && (
                            <div className="mt-4 p-3 bg-primary/10 rounded-xl border border-primary/20 text-center animate-pulse">
                                <p className="text-[10px] text-primary font-bold uppercase">เลือกช่องที่ต้องการวางทีม: {selectedTeamName}</p>
                            </div>
                          )}
                       </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Match Cards Side - Vertical List */}
                <div className="flex-1 space-y-6 w-full">
                    <div className="flex flex-col gap-6">
                        {knockout8Matches.map((m, i) => (
                        <MatchCard 
                          match={m} 
                          onUpdateScore={updateKnockout8Score} 
                          onUpdatePenalty={updateKnockout8Penalty}
                          onUpdateTime={updateKnockout8Time}
                          onSetTeam={setKnockout8Team}
                          teamLogos={teamLogos}
                          teamRanks={teamRanks}
                          selectedTeamName={selectedTeamName}
                          setSelectedTeamName={setSelectedTeamName}
                          key={m.id}
                        />
                        ))}
                    </div>
                </div>
              </div>
            </motion.section>
          )}

          {activePage === Page.KNOCKOUT_FINAL && (
            <motion.section
              key="knockoutFinal"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-12"
            >
              <div className="flex flex-col md:flex-row justify-between items-center gap-4 no-print border-b border-white/5 pb-6">
                <div className="text-left w-full md:w-auto">
                    <h2 className="text-xl font-bold text-primary uppercase tracking-widest flex items-center gap-2">
                        <Trophy className="w-5 h-5" /> รอบรองชนะเลิศ - รอบชิงชนะเลิศ
                    </h2>
                </div>
                <div className="flex flex-wrap gap-2 w-full md:w-auto justify-center md:justify-end">
                    <button 
                      onClick={autoPopulateFinals}
                      className="flex-1 md:flex-none bg-green-600 text-white px-6 py-2 rounded-xl text-xs font-bold hover:bg-green-500 transition-all flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" /> ดึงผู้ชนะจากรอบ 8 ทีม
                    </button>
                    <button 
                      onClick={generateKnockoutFinals}
                      className="flex-1 md:flex-none bg-blue-600 text-white px-6 py-2 rounded-xl text-xs font-bold hover:bg-blue-500 transition-all flex items-center justify-center gap-2"
                    >
                      รีเซ็ตตาราง
                    </button>
                    <button 
                      onClick={() => window.print()}
                      className="flex-1 md:flex-none bg-primary text-black px-6 py-2 rounded-xl text-xs font-bold hover:bg-primary-light transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
                    >
                      <Printer className="w-4 h-4" /> พิมพ์รอบชิง
                    </button>
                </div>
              </div>

              {/* Tournament Progress View - Vertical Stack */}
              <div className="max-w-4xl mx-auto space-y-16">
                
                {/* Semi-Finals Section */}
                <div className="space-y-8">
                  <div className="flex items-center gap-4">
                    <div className="h-[2px] flex-1 bg-gradient-to-r from-transparent to-white/10" />
                    <h3 className="text-xs font-black text-slate-500 uppercase tracking-[0.3em] whitespace-nowrap">Semi-Finals (รอบรองชนะเลิศ)</h3>
                    <div className="h-[2px] flex-1 bg-gradient-to-l from-transparent to-white/10" />
                  </div>
                  
                  <div className="grid grid-cols-1 gap-6">
                    {knockoutSemiMatches.map((m) => (
                      <MatchCard 
                        key={m.id}
                        match={m} 
                        onUpdateScore={updateSemiScore} 
                        onUpdatePenalty={updateSemiPenalty}
                        onUpdateTime={updateSemiTime}
                        onSetTeam={setSemiTeam}
                        teamLogos={teamLogos}
                        teamRanks={teamRanks}
                        isWhiteNames={true}
                        selectedTeamName={selectedTeamName}
                        setSelectedTeamName={setSelectedTeamName}
                      />
                    ))}
                  </div>
                </div>

                {/* Trophy Divider */}
                <div className="relative py-8 flex items-center justify-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
                  </div>
                  <div className="relative bg-[#0a0a0c] px-10">
                    <div className="relative">
                      <div className="absolute inset-0 blur-xl bg-primary/40 rounded-full animate-pulse" />
                      <Trophy className="w-16 h-16 text-primary relative z-10 drop-shadow-[0_0_15px_rgba(212,175,55,0.8)]" />
                    </div>
                  </div>
                </div>

                {/* Finals Section */}
                <div className="space-y-10">
                  <div className="text-center space-y-2">
                    <h3 className="text-3xl font-black text-white italic uppercase tracking-[0.2em] textShadow-lg">Grand Final</h3>
                    <p className="text-[10px] font-bold text-primary uppercase tracking-widest opacity-60">การแข่งขันรอบชิงชนะเลิศ</p>
                  </div>

                  <div className="scale-105 md:scale-110 transition-transform">
                    {knockoutFinalMatch[0] && (
                      <MatchCard 
                        match={knockoutFinalMatch[0]} 
                        onUpdateScore={updateFinalScore} 
                        onUpdatePenalty={updateFinalPenalty}
                        onUpdateTime={updateFinalTime}
                        onSetTeam={setFinalTeam}
                        teamLogos={teamLogos}
                        teamRanks={teamRanks}
                        isChampionship={true}
                        isWhiteNames={true}
                        selectedTeamName={selectedTeamName}
                        setSelectedTeamName={setSelectedTeamName}
                      />
                    )}
                  </div>
                </div>

              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      {/* Floating Action Menu */}
      <div className="fixed bottom-6 right-6 flex flex-col gap-3 no-print z-[9999]">
        <button
          onClick={handleSaveImage}
          className="w-14 h-14 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-2xl hover:bg-emerald-600 hover:scale-110 active:scale-95 transition-all group relative border-2 border-white/10"
          title="บันทึกเป็นรูปภาพ"
        >
          <ImageIcon className="w-6 h-6" />
          <div className="absolute right-full mr-4 px-3 py-1.5 bg-slate-900 border border-white/10 text-white text-xs font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none shadow-xl">
            บันทึกเป็นรูปภาพ
          </div>
        </button>
        <button
          onClick={() => window.print()}
          className="w-14 h-14 bg-primary text-slate-900 rounded-full flex items-center justify-center shadow-2xl hover:bg-primary-light hover:scale-110 active:scale-95 transition-all group relative border-2 border-slate-900/10"
          title="พิมพ์หน้านี้"
        >
          <Printer className="w-6 h-6" />
          <div className="absolute right-full mr-4 px-3 py-1.5 bg-slate-900 border border-white/10 text-white text-xs font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none shadow-xl">
            พิมพ์หน้านี้
          </div>
        </button>
      </div>
    </div>
    </div>
  );
}
