import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithCustomToken, 
  signInAnonymously, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  setDoc, 
  collection, 
  onSnapshot 
} from 'firebase/firestore';
import { 
  CheckCircle2, 
  Calendar as CalendarIcon, 
  Award, 
  Clock, 
  TrendingUp, 
  ChevronLeft, 
  ChevronRight, 
  Moon, 
  Sun, 
  BookOpen, 
  Flame, 
  Check, 
  X, 
  MapPin, 
  Sparkles,
  CloudCheck,
  ShieldCheck,
  UserCheck,
  User,
  AlertCircle,
  HelpCircle,
  BarChart3,
  ListTodo
} from 'lucide-react';

// --- Konfigurasi Firebase ---
const firebaseConfig = typeof __firebase_config !== 'undefined' 
  ? JSON.parse(__firebase_config) 
  : {
      apiKey: "demo-key",
      authDomain: "demo.firebaseapp.com",
      projectId: "demo-project",
      storageBucket: "demo.appspot.com",
      messagingSenderId: "123456789",
      appId: "1:123456789:web:abcdef"
    };

const appId = typeof __app_id !== 'undefined' ? __app_id : 'shalat-tracker-default';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- Data Referensi Kota & Jadwal Default ---
const CITIES = [
  { id: '1301', name: 'Jakarta' },
  { id: '1203', name: 'Bandung' },
  { id: '1609', name: 'Surabaya' },
  { id: '1401', name: 'Yogyakarta' },
  { id: '1501', name: 'Semarang' },
  { id: '0228', name: 'Medan' },
  { id: '2213', name: 'Makassar' },
  { id: '0815', name: 'Palembang' }
];

const HADITHS = [
  { text: "Shalat adalah tiang agama. Barangsiapa mendirikannya maka ia telah mendirikan agama.", narrator: "HR. Baihaqi" },
  { text: "Amalan yang pertama kali dihisab dari seorang hamba pada hari kiamat adalah shalat.", narrator: "HR. Abu Daud" },
  { text: "Shalat berjamaah lebih utama daripada shalat sendirian sebanyak 27 derajat.", narrator: "HR. Bukhari & Muslim" },
  { text: "Jadikanlah sabar dan shalat sebagai penolongmu.", narrator: "QS. Al-Baqarah: 45" }
];

const FARDHU_PRAYERS = [
  { id: 'subuh', name: 'Subuh', rakaat: 2, icon: Moon, color: 'from-indigo-600 to-blue-700' },
  { id: 'dzuhur', name: 'Dzuhur', rakaat: 4, icon: Sun, color: 'from-amber-500 to-orange-600' },
  { id: 'ashar', name: 'Ashar', rakaat: 4, icon: Sun, color: 'from-orange-500 to-amber-600' },
  { id: 'maghrib', name: 'Maghrib', rakaat: 3, icon: Moon, color: 'from-rose-600 to-red-700' },
  { id: 'isya', name: 'Isya', rakaat: 4, icon: Moon, color: 'from-slate-700 to-indigo-900' }
];

const SUNNAH_PRAYERS = [
  { id: 'tahajud', name: 'Tahajud / Qiyamul Lail' },
  { id: 'duha', name: 'Duha' },
  { id: 'rawatib', name: 'Rawatib (Qabliyah/Ba\'diyah)' },
  { id: 'witir', name: 'Witir' }
];

const STATUS_OPTIONS = [
  { id: 'jamaah', label: 'Berjamaah', color: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-700', badgeColor: 'bg-emerald-500' },
  { id: 'munfarid', label: 'Munfarid (Sendiri)', color: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-700', badgeColor: 'bg-blue-500' },
  { id: 'masbuk', label: 'Masbuk / Terlambat', color: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-700', badgeColor: 'bg-amber-500' },
  { id: 'qada', label: 'Qada / Terlewat', color: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-700', badgeColor: 'bg-rose-500' }
];

export default function App() {
  const [user, setUser] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [prayerLogs, setPrayerLogs] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedCity, setSelectedCity] = useState('1301'); // Jakarta default
  const [schedule, setSchedule] = useState(null);
  const [activeTab, setActiveTab] = useState('tracker'); // tracker | schedule | stats | notes
  const [dailyNote, setDailyNote] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Random quote index
  const randomHadith = useMemo(() => {
    const day = new Date(selectedDate).getDate();
    return HADITHS[day % HADITHS.length];
  }, [selectedDate]);

  // 1. Inisialisasi Autentikasi Firebase
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Gagal melakukan autentikasi:", err);
        try {
          await signInAnonymously(auth);
        } catch (e) {
          console.error("Fallback anonymous auth gagal:", e);
        }
      }
    };

    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  // 2. Langganan Data Firestore Real-time
  useEffect(() => {
    if (!user) return;

    // Sesuai aturan: /artifacts/{appId}/users/{userId}/prayers
    const prayersCol = collection(db, 'artifacts', appId, 'users', user.uid, 'prayers');

    const unsubscribe = onSnapshot(prayersCol, (snapshot) => {
      const logs = {};
      snapshot.docs.forEach((doc) => {
        logs[doc.id] = doc.data();
      });
      setPrayerLogs(logs);
      setLoading(false);
    }, (error) => {
      console.error("Gagal membaca data Firestore:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  // Set catatan harian ketika tanggal berubah
  useEffect(() => {
    if (prayerLogs[selectedDate] && prayerLogs[selectedDate].note) {
      setDailyNote(prayerLogs[selectedDate].note);
    } else {
      setDailyNote('');
    }
  }, [selectedDate, prayerLogs]);

  // Fetch Jadwal Sholat API
  useEffect(() => {
    const fetchSchedule = async () => {
      const dateObj = new Date(selectedDate);
      const year = dateObj.getFullYear();
      const month = String(dateObj.getMonth() + 1).padStart(2, '0');
      const day = String(dateObj.getDate()).padStart(2, '0');

      try {
        const res = await fetch(`https://api.myquran.com/v2/sholat/jadwal/${selectedCity}/${year}/${month}/${day}`);
        const data = await res.json();
        if (data && data.data && data.data.jadwal) {
          setSchedule(data.data.jadwal);
        } else {
          setSchedule(getFallbackSchedule());
        }
      } catch (err) {
        setSchedule(getFallbackSchedule());
      }
    };

    fetchSchedule();
  }, [selectedCity, selectedDate]);

  // Jadwal estimasi jika API tidak dapat dijangkau
  const getFallbackSchedule = () => ({
    subuh: '04:35',
    dzuhur: '12:02',
    ashar: '15:18',
    maghrib: '18:05',
    isya: '19:15'
  });

  // Fungsi simpan status sholat fardhu
  const handleStatusChange = async (prayerId, status) => {
    if (!user) return;

    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'prayers', selectedDate);
    const currentData = prayerLogs[selectedDate] || {};
    const updatedPrayers = { ...(currentData.prayers || {}) };

    // Jika diklik status yang sama, maka batalkan (toggle)
    if (updatedPrayers[prayerId] === status) {
      delete updatedPrayers[prayerId];
    } else {
      updatedPrayers[prayerId] = status;
    }

    const payload = {
      ...currentData,
      date: selectedDate,
      prayers: updatedPrayers,
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(docRef, payload, { merge: true });
    } catch (err) {
      console.error("Gagal menyimpan sholat:", err);
    }
  };

  // Fungsi simpan sholat sunnah
  const handleSunnahToggle = async (sunnahId) => {
    if (!user) return;

    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'prayers', selectedDate);
    const currentData = prayerLogs[selectedDate] || {};
    const updatedSunnah = { ...(currentData.sunnah || {}) };

    updatedSunnah[sunnahId] = !updatedSunnah[sunnahId];

    const payload = {
      ...currentData,
      date: selectedDate,
      sunnah: updatedSunnah,
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(docRef, payload, { merge: true });
    } catch (err) {
      console.error("Gagal menyimpan sholat sunnah:", err);
    }
  };

  // Simpan catatan harian
  const handleSaveNote = async () => {
    if (!user) return;
    setIsSavingNote(true);

    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'prayers', selectedDate);
    const currentData = prayerLogs[selectedDate] || {};

    try {
      await setDoc(docRef, {
        ...currentData,
        date: selectedDate,
        note: dailyNote,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      console.error("Gagal menyimpan catatan:", err);
    } finally {
      setIsSavingNote(false);
    }
  };

  // Navigasi tanggal
  const changeDate = (days) => {
    const curr = new Date(selectedDate);
    curr.setDate(curr.getDate() + days);
    setSelectedDate(curr.toISOString().split('T')[0]);
  };

  // Hitung statistik hari ini
  const currentDayData = prayerLogs[selectedDate] || {};
  const currentPrayers = currentDayData.prayers || {};
  const completedFardhuCount = Object.keys(currentPrayers).filter(k => currentPrayers[k] && currentPrayers[k] !== 'qada').length;
  const fardhuProgressPercentage = Math.round((completedFardhuCount / 5) * 100);

  // Hitung Streak
  const streakCount = useMemo(() => {
    let streak = 0;
    let checkDate = new Date();

    for (let i = 0; i < 365; i++) {
      const dateStr = checkDate.toISOString().split('T')[0];
      const dayData = prayerLogs[dateStr]?.prayers || {};
      const completed = Object.keys(dayData).filter(k => dayData[k] && dayData[k] !== 'qada').length;

      if (completed === 5) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        // Jika hari ini belum lengkap, cek apakah kemarin lengkap untuk mempertahankan streak kemarin
        if (i === 0) {
          checkDate.setDate(checkDate.getDate() - 1);
          continue;
        }
        break;
      }
    }
    return streak;
  }, [prayerLogs]);

  // Format Tanggal Indonesia
  const formattedDate = useMemo(() => {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(selectedDate).toLocaleDateString('id-ID', options);
  }, [selectedDate]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans pb-12">
      {/* Top Header / Banner */}
      <header className="bg-emerald-700 dark:bg-emerald-900 text-white shadow-lg">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Moon className="w-7 h-7 text-emerald-300" />
                <h1 className="text-2xl font-bold tracking-tight">Shalat Tracker</h1>
              </div>
              <p className="text-emerald-100 text-sm mt-1">
                Catat ibadah sholat harian & tersimpan permanen di cloud
              </p>
            </div>

            {/* Cloud Status Info */}
            <div className="flex items-center gap-3 bg-emerald-800/60 dark:bg-emerald-950/60 backdrop-blur px-3 py-2 rounded-xl text-xs border border-emerald-500/30">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
              <div>
                <span className="font-semibold block text-emerald-200">Database Cloud Aktif</span>
                <span className="text-emerald-300/80 font-mono text-[10px]">
                  ID: {user ? user.uid.substring(0, 8) + '...' : 'Menghubungkan...'}
                </span>
              </div>
            </div>
          </div>

          {/* Navigation Bar / Tabs */}
          <div className="flex items-center space-x-1 mt-6 border-b border-emerald-600/50 overflow-x-auto pb-1 scrollbar-none">
            <button
              onClick={() => setActiveTab('tracker')}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
                activeTab === 'tracker'
                  ? 'bg-slate-50 dark:bg-slate-950 text-emerald-800 dark:text-emerald-400 font-bold'
                  : 'text-emerald-100 hover:bg-emerald-600/40'
              }`}
            >
              <ListTodo className="w-4 h-4" /> Presensi Sholat
            </button>
            <button
              onClick={() => setActiveTab('schedule')}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
                activeTab === 'schedule'
                  ? 'bg-slate-50 dark:bg-slate-950 text-emerald-800 dark:text-emerald-400 font-bold'
                  : 'text-emerald-100 hover:bg-emerald-600/40'
              }`}
            >
              <Clock className="w-4 h-4" /> Jadwal Sholat
            </button>
            <button
              onClick={() => setActiveTab('stats')}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
                activeTab === 'stats'
                  ? 'bg-slate-50 dark:bg-slate-950 text-emerald-800 dark:text-emerald-400 font-bold'
                  : 'text-emerald-100 hover:bg-emerald-600/40'
              }`}
            >
              <BarChart3 className="w-4 h-4" /> Statistik
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap ${
                activeTab === 'notes'
                  ? 'bg-slate-50 dark:bg-slate-950 text-emerald-800 dark:text-emerald-400 font-bold'
                  : 'text-emerald-100 hover:bg-emerald-600/40'
              }`}
            >
              <BookOpen className="w-4 h-4" /> Catatan & Doa
            </button>
          </div>
        </div>
      </header>

      {/* Container Utama */}
      <main className="max-w-4xl mx-auto px-4 mt-6">
        {/* Date Selector & Summary Bar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-4 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            
            {/* Navigasi Tanggal */}
            <div className="flex items-center justify-between sm:justify-start gap-2">
              <button
                onClick={() => changeDate(-1)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                title="Hari Sebelumnya"
              >
                <ChevronLeft className="w-5 h-5 text-slate-600 dark:text-slate-300" />
              </button>

              <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <CalendarIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent font-semibold text-sm focus:outline-none text-slate-800 dark:text-slate-100 cursor-pointer"
                />
              </div>

              <button
                onClick={() => changeDate(1)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                title="Hari Berikutnya"
              >
                <ChevronRight className="w-5 h-5 text-slate-600 dark:text-slate-300" />
              </button>

              <button
                onClick={() => setSelectedDate(new Date().toISOString().split('T')[0])}
                className="text-xs px-2.5 py-1 bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-medium rounded-lg hover:bg-emerald-200 transition-colors"
              >
                Hari Ini
              </button>
            </div>

            {/* Streak & Ringkasan Harian */}
            <div className="flex items-center gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-950/50 px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-800">
                <Flame className="w-5 h-5 text-amber-500 fill-amber-500 animate-bounce" />
                <div>
                  <span className="text-xs text-amber-700 dark:text-amber-300 block leading-none">Streak Sholat</span>
                  <span className="font-bold text-amber-900 dark:text-amber-100 text-sm">{streakCount} Hari</span>
                </div>
              </div>

              <div className="flex-1 md:w-36">
                <div className="flex justify-between text-xs mb-1 font-medium">
                  <span>Selesai</span>
                  <span className="text-emerald-600 dark:text-emerald-400">{completedFardhuCount}/5 Sholat</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${fardhuProgressPercentage}%` }}
                  ></div>
                </div>
              </div>
            </div>

          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-medium text-center sm:text-left">
            {formattedDate}
          </div>
        </div>

        {/* Tab 1: Presensi Sholat */}
        {activeTab === 'tracker' && (
          <div className="space-y-6">
            
            {/* Hadits Hari Ini */}
            <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm italic text-slate-700 dark:text-slate-300">"{randomHadith.text}"</p>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-1">— {randomHadith.narrator}</p>
              </div>
            </div>

            {/* Section 1: Sholat Fardhu */}
            <div>
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-3 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" /> Sholat Fardhu 5 Waktu
              </h2>

              <div className="grid grid-cols-1 gap-4">
                {FARDHU_PRAYERS.map((prayer) => {
                  const IconComponent = prayer.icon;
                  const currentStatus = currentPrayers[prayer.id];
                  const time = schedule ? schedule[prayer.id] : '--:--';

                  return (
                    <div
                      key={prayer.id}
                      className="bg-white dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-800 hover:border-emerald-300 transition-all"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        
                        {/* Info Nama Sholat */}
                        <div className="flex items-center gap-3">
                          <div className={`p-3 rounded-xl bg-gradient-to-br ${prayer.color} text-white shadow-sm`}>
                            <IconComponent className="w-6 h-6" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">{prayer.name}</h3>
                              <span className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-md">
                                {prayer.rakaat} Rakaat
                              </span>
                            </div>
                            <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" /> Waktu: {time} WIB
                            </span>
                          </div>
                        </div>

                        {/* Opsi Status Sholat */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full sm:w-auto">
                          {STATUS_OPTIONS.map((status) => {
                            const isSelected = currentStatus === status.id;
                            return (
                              <button
                                key={status.id}
                                onClick={() => handleStatusChange(prayer.id, status.id)}
                                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all duration-200 flex items-center justify-center gap-1.5 ${
                                  isSelected
                                    ? `${status.color} shadow-sm ring-2 ring-emerald-500/30 scale-[1.02]`
                                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                                }`}
                              >
                                <span className={`w-2 h-2 rounded-full ${status.badgeColor}`}></span>
                                {status.label}
                              </button>
                            );
                          })}
                        </div>

                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Sholat Sunnah */}
            <div className="pt-4">
              <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-3 flex items-center gap-2">
                <Sun className="w-5 h-5 text-amber-500" /> Amalan Sholat Sunnah
              </h2>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SUNNAH_PRAYERS.map((sunnah) => {
                  const isChecked = currentDayData.sunnah && currentDayData.sunnah[sunnah.id];
                  return (
                    <button
                      key={sunnah.id}
                      onClick={() => handleSunnahToggle(sunnah.id)}
                      className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                        isChecked
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <span className="text-sm font-medium">{sunnah.name}</span>
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-colors ${
                        isChecked
                          ? 'bg-amber-500 border-amber-600 text-white'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}>
                        {isChecked && <Check className="w-4 h-4 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

          </div>
        )}

        {/* Tab 2: Jadwal Sholat */}
        {activeTab === 'schedule' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 space-y-6">
            
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-emerald-600" /> Jadwal Sholat Waktu Indonesia
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Menampilkan jadwal berdasarkan lokasi kota terdekat
                </p>
              </div>

              {/* Selector Kota */}
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">Pilih Kota:</label>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-sm rounded-xl px-3 py-2 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tampilan Kartu Waktu */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {FARDHU_PRAYERS.map((prayer) => {
                const time = schedule ? schedule[prayer.id] : '--:--';
                return (
                  <div key={prayer.id} className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl text-center border border-slate-200 dark:border-slate-700/50">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-1">{prayer.name}</span>
                    <span className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono">{time}</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-1">WIB</span>
                  </div>
                );
              })}
            </div>

            <div className="bg-emerald-50 dark:bg-emerald-950/30 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 shrink-0 text-emerald-600" />
              <span>Jadwal disinkronkan secara otomatis berdasarkan Kementerian Agama Republik Indonesia (Kemenag).</span>
            </div>

          </div>
        )}

        {/* Tab 3: Statistik */}
        {activeTab === 'stats' && (
          <div className="space-y-6">
            
            {/* Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Streak Hari Ini</span>
                  <Flame className="w-5 h-5 text-amber-500" />
                </div>
                <div className="text-3xl font-bold text-amber-600 dark:text-amber-400">{streakCount} Hari</div>
                <p className="text-[11px] text-slate-400 mt-1">Berturut-turut lengkap 5 waktu</p>
              </div>

              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Hari Terpenuhi</span>
                  <Award className="w-5 h-5 text-emerald-500" />
                </div>
                <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                  {Object.keys(prayerLogs).filter(d => {
                    const p = prayerLogs[d]?.prayers || {};
                    return Object.keys(p).filter(k => p[k] && p[k] !== 'qada').length === 5;
                  }).length} Hari
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Total pencapaian seluruh waktu</p>
              </div>

              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Total Entry</span>
                  <CalendarIcon className="w-5 h-5 text-blue-500" />
                </div>
                <div className="text-3xl font-bold text-blue-600 dark:text-blue-400">
                  {Object.keys(prayerLogs).length} Hari
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Tercatat di database cloud</p>
              </div>
            </div>

            {/* Riwayat Ringkas */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <h3 className="font-bold text-base mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-600" /> Riwayat Catatan Terakhir
              </h3>

              {Object.keys(prayerLogs).length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">Belum ada data sholat yang tercatat.</p>
              ) : (
                <div className="space-y-3">
                  {Object.keys(prayerLogs)
                    .sort((a, b) => new Date(b) - new Date(a))
                    .slice(0, 7)
                    .map((dateKey) => {
                      const dayPrayers = prayerLogs[dateKey]?.prayers || {};
                      const count = Object.keys(dayPrayers).filter(k => dayPrayers[k] && dayPrayers[k] !== 'qada').length;
                      
                      return (
                        <div key={dateKey} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                          <span className="text-sm font-medium font-mono">{dateKey}</span>
                          <div className="flex items-center gap-2">
                            <div className="w-24 bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                              <div
                                className="bg-emerald-500 h-2 rounded-full"
                                style={{ width: `${(count / 5) * 100}%` }}
                              ></div>
                            </div>
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{count}/5</span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

          </div>
        )}

        {/* Tab 4: Catatan & Doa */}
        {activeTab === 'notes' && (
          <div className="space-y-6">
            
            {/* Jurnal Evaluasi Diri */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <h3 className="font-bold text-base mb-2 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-600" /> Jurnal & Refleksi Ibadah ({selectedDate})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Tuliskan catatan evaluasi diri, kebaikan harian, atau hal yang ingin diperbaiki hari ini.
              </p>

              <textarea
                value={dailyNote}
                onChange={(e) => setDailyNote(e.target.value)}
                placeholder="Contoh: Hari ini Alhamdulillah sholat subuh tepat waktu di masjid. Ingin membiasakan membaca Al-Qur'an setelah maghrib..."
                className="w-full h-32 p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100 resize-none"
              ></textarea>

              <div className="flex justify-end mt-3">
                <button
                  onClick={handleSaveNote}
                  disabled={isSavingNote}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-colors flex items-center gap-2 shadow-sm"
                >
                  {isSavingNote ? 'Menyimpan...' : 'Simpan Catatan'}
                </button>
              </div>
            </div>

            {/* Bacaan Niat Sholat 5 Waktu */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <h3 className="font-bold text-base mb-4">Panduan Niat Sholat Fardhu</h3>
              <div className="space-y-4 text-sm">
                
                <div className="p-3 border-l-4 border-indigo-500 bg-slate-50 dark:bg-slate-800/40 rounded-r-xl">
                  <span className="font-bold block text-indigo-700 dark:text-indigo-400">Niat Sholat Subuh</span>
                  <p className="font-serif text-right text-base my-1">أُصَلِّى فَرْضَ الصُّبْحِ رَكْعَتَيْنِ مُسْتَقْبِلَ الْقِبْلَةِ أَدَاءً لِلَّهِ تَعَالَى</p>
                  <p className="text-xs text-slate-500 italic">"Ushallii fardhash-shubhi rak'ataini mustaqbilal qiblati adaa'an lillaahi ta'aalaa."</p>
                </div>

                <div className="p-3 border-l-4 border-amber-500 bg-slate-50 dark:bg-slate-800/40 rounded-r-xl">
                  <span className="font-bold block text-amber-700 dark:text-amber-400">Niat Sholat Dzuhur</span>
                  <p className="font-serif text-right text-base my-1">أُصَلِّى فَرْضَ الظُّهْرِ أَرْبَعَ رَكَعَاتٍ مُسْتَقْبِلَ الْقِبْلَةِ أَدَاءً لِلَّهِ تَعَالَى</p>
                  <p className="text-xs text-slate-500 italic">"Ushallii fardhazh-zhuhri arba'a raka'aatim mustaqbilal qiblati adaa'an lillaahi ta'aalaa."</p>
                </div>

              </div>
            </div>

          </div>
        )}

      </main>
    </div>
  );
}