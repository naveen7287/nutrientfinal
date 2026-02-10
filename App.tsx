
import React, { useState, useEffect, useMemo } from 'react';
import { HashRouter as Router, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { 
  Home, 
  Camera, 
  User, 
  Zap, 
  X, 
  ChevronLeft, 
  Utensils, 
  ChefHat, 
  PlusCircle, 
  Trash2, 
  Check, 
  RotateCcw, 
  Save, 
  ShieldAlert,
  Clock,
  Flame,
  Scale
} from 'lucide-react';
import { UserProfile, GoalType, LoggedMeal, IngredientItem } from './types';
import { ACTIVITY_MULTIPLIERS } from './constants';
import { analyzeFoodImage, FoodRecognitionResult, getSmartAdvice, getFoodSuggestions } from './services/geminiService';

const AppContext = React.createContext<{
  profile: UserProfile;
  setProfile: (p: UserProfile) => void;
  dailyTarget: number;
  history: LoggedMeal[];
  logMeal: (meal: LoggedMeal) => void;
} | null>(null);

const ProfilePage: React.FC = () => {
  const context = React.useContext(AppContext);
  const navigate = useNavigate();
  const [form, setForm] = useState<UserProfile>(context?.profile || {
    name: '', avatar: 'https://cdn-icons-png.flaticon.com/512/149/149071.png',
    age: 0, gender: 'male', height: 0, weight: 0, activityLevel: 'moderate', goal: 'maintain', healthIssues: []
  });
  const [tempIssue, setTempIssue] = useState('');

  if (!context) return null;

  const handleSave = () => {
    if (!form.name || !form.age || !form.weight) return alert("Fill in your name and metrics.");
    context.setProfile(form);
    navigate('/');
  };

  const addIssue = () => {
    if (tempIssue && !form.healthIssues.includes(tempIssue)) {
      setForm({...form, healthIssues: [...form.healthIssues, tempIssue]});
      setTempIssue('');
    }
  };

  return (
    <div className="space-y-8 animate-in slide-in-from-right-10 duration-500 max-w-2xl mx-auto pb-20">
      <h1 className="text-4xl font-black text-slate-800 font-display">Health Profile</h1>
      <div className="bg-white p-8 rounded-[40px] border border-slate-200 shadow-sm space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-1">
             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Identity</label>
             <input className="w-full bg-slate-50 border p-4 rounded-2xl outline-none font-bold" placeholder="Full Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
          </div>
          <div className="space-y-1">
             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Age</label>
             <input type="number" className="w-full bg-slate-50 border p-4 rounded-2xl outline-none" placeholder="Years" value={form.age || ''} onChange={e => setForm({...form, age: Number(e.target.value)})} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-1">
             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Height (cm)</label>
             <input type="number" className="bg-slate-50 border w-full p-4 rounded-2xl outline-none" placeholder="cm" value={form.height || ''} onChange={e => setForm({...form, height: Number(e.target.value)})} />
          </div>
          <div className="space-y-1">
             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Weight (kg)</label>
             <input type="number" className="bg-slate-50 border w-full p-4 rounded-2xl outline-none" placeholder="kg" value={form.weight || ''} onChange={e => setForm({...form, weight: Number(e.target.value)})} />
          </div>
        </div>
        <div className="space-y-4">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Allergies & Medical Conditions</label>
          <div className="flex gap-2">
            <input className="flex-1 bg-slate-50 border p-4 rounded-2xl outline-none" placeholder="e.g. Nut Allergy, Type 2 Diabetes" value={tempIssue} onChange={e => setTempIssue(e.target.value)} onKeyDown={e => e.key === 'Enter' && addIssue()} />
            <button onClick={addIssue} className="bg-slate-900 text-white px-6 rounded-2xl font-bold">Add</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {form.healthIssues.map(issue => (
              <span key={issue} className="bg-emerald-50 text-emerald-700 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border border-emerald-100 shadow-sm">
                {issue}
                <X className="w-3 h-3 cursor-pointer" onClick={() => setForm({...form, healthIssues: form.healthIssues.filter(i => i !== issue)})} />
              </span>
            ))}
          </div>
        </div>
        <button onClick={handleSave} className="w-full bg-emerald-500 text-white py-5 rounded-[24px] font-black uppercase tracking-widest shadow-xl shadow-emerald-100 flex items-center justify-center gap-2">
          <Save className="w-5 h-5" /> Update Health Record
        </button>
      </div>
    </div>
  );
};

const ScanPage: React.FC = () => {
  const context = React.useContext(AppContext);
  const navigate = useNavigate();
  const [image, setImage] = useState<string | null>(null);
  const [base64, setBase64] = useState<string>('');
  const [isScanning, setIsScanning] = useState(false);
  const [result, setResult] = useState<FoodRecognitionResult | null>(null);
  const [activeIngredients, setActiveIngredients] = useState<IngredientItem[]>([]);
  const [totalWeight, setTotalWeight] = useState<number>(200);
  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState({ name: '', cals: 0 });
  const [sourceFeedback, setSourceFeedback] = useState<'none' | 'correct' | 'incorrect'>('none');

  const totalMealCals = useMemo(() => {
    const baseCals = activeIngredients.reduce((acc, i) => acc + i.calories, 0);
    const suggestedWeight = result?.suggestedPortionSize || 200;
    return Math.round(baseCals * (totalWeight / suggestedWeight));
  }, [activeIngredients, totalWeight, result]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && context) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const b64 = (reader.result as string).split(',')[1];
        setImage(reader.result as string);
        setBase64(b64);
        setIsScanning(true);
        try {
          const res = await analyzeFoodImage(b64, context.profile);
          setResult(res);
          setActiveIngredients(res.ingredients);
          setTotalWeight(res.suggestedPortionSize);
        } catch (e) { console.error(e); } finally { setIsScanning(false); }
      };
      reader.readAsDataURL(file);
    }
  };

  const reAnalyze = async () => {
    if (!context) return;
    setIsScanning(true);
    try {
      const res = await analyzeFoodImage(base64, context.profile);
      setResult(res);
      setActiveIngredients(res.ingredients);
      setSourceFeedback('none');
    } catch (e) { console.error(e); } finally { setIsScanning(false); }
  };

  const handleLog = () => {
    if (result && context) {
      context.logMeal({
        id: Date.now().toString(),
        name: result.foodName,
        calories: totalMealCals,
        timestamp: Date.now(),
        image: image || undefined
      });
      navigate('/');
    }
  };

  if (isScanning) return (
    <div className="h-96 flex flex-col items-center justify-center space-y-6">
      <div className="w-16 h-16 border-4 border-slate-100 border-t-emerald-500 rounded-full animate-spin" />
      <div className="text-center">
        <p className="font-black text-slate-800 uppercase tracking-widest text-sm">Vision Engine Online</p>
        <p className="text-slate-400 text-xs mt-1">Decoding nutritional biomarkers...</p>
      </div>
    </div>
  );

  if (result) return (
    <div className="space-y-8 animate-in slide-in-from-bottom-10 duration-500 pb-20">
      <div className="flex items-center gap-4">
        <button onClick={() => setResult(null)} className="p-3 border rounded-full hover:bg-white"><ChevronLeft /></button>
        <h1 className="text-3xl font-black font-display tracking-tight text-slate-800">Scan Summary</h1>
      </div>

      {result.healthWarning && (
        <div className="bg-rose-50 border-2 border-rose-200 rounded-[32px] p-6 space-y-2 animate-bounce shadow-lg shadow-rose-100">
          <div className="flex items-center gap-3 text-rose-600">
            <ShieldAlert className="w-8 h-8" />
            <h3 className="font-black uppercase text-lg">Health Guard Alert</h3>
          </div>
          <p className="font-bold text-rose-800">Risk for {result.healthWarning.condition}: {result.healthWarning.risk}</p>
          <div className="bg-white/50 p-4 rounded-xl border border-rose-100 text-sm text-rose-700 italic">
            "{result.healthWarning.consequences}"
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <img src={image!} className="w-full h-[400px] object-cover rounded-[40px] shadow-2xl border-4 border-white" />
          
          <div className="bg-white p-8 rounded-[40px] border border-slate-200 shadow-sm space-y-4">
             <div className="flex justify-between items-center">
               <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Adjust Portion Weight</label>
               <span className="bg-slate-900 text-white px-3 py-1 rounded-lg font-bold text-xs">{totalWeight}g</span>
             </div>
             <input 
               type="range" min="50" max="1000" step="10" 
               className="w-full accent-emerald-500 h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer"
               value={totalWeight}
               onChange={(e) => setTotalWeight(Number(e.target.value))}
             />
          </div>

          <div className="bg-slate-900 text-white p-8 rounded-[40px] shadow-xl flex justify-between items-center">
            <div className="space-y-1">
              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Detection Source</p>
              <div className="flex items-center gap-3 text-emerald-400">
                {result.likelySource === 'homemade' ? <ChefHat /> : <Utensils />}
                <span className="text-xl font-bold capitalize text-white">{result.likelySource}</span>
              </div>
            </div>
            {sourceFeedback === 'none' ? (
              <div className="flex gap-2">
                <button onClick={() => setSourceFeedback('correct')} className="bg-emerald-500 p-3 rounded-2xl hover:bg-emerald-600 transition-colors"><Check /></button>
                <button onClick={() => { setSourceFeedback('incorrect'); reAnalyze(); }} className="bg-rose-500 p-3 rounded-2xl hover:bg-rose-600 transition-colors"><RotateCcw /></button>
              </div>
            ) : <span className="text-emerald-400 font-black uppercase text-xs">Feedback Sent ✓</span>}
          </div>
        </div>

        <div className="space-y-8">
          <div className="px-2">
            <h2 className="text-5xl font-black text-slate-800 font-display leading-none">{result.foodName}</h2>
            <div className="flex items-baseline gap-2 mt-4">
              <span className="text-8xl font-black text-emerald-500 tracking-tighter">{totalMealCals}</span>
              <span className="text-xl font-black text-slate-400 uppercase tracking-widest">Kcal</span>
            </div>
          </div>

          <div className="bg-white border p-8 rounded-[40px] shadow-sm space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ingredients Composition</h3>
              <button onClick={() => setShowAdd(!showAdd)} className="text-[10px] font-black text-emerald-600 flex items-center gap-1 hover:underline"><PlusCircle className="w-3 h-3" /> Add Item</button>
            </div>
            
            <div className="flex flex-wrap gap-2">
              {activeIngredients.map((ing, i) => (
                <div key={i} className="bg-slate-50 border pr-1 pl-4 py-2 rounded-2xl flex items-center gap-3 group hover:border-rose-300 transition-all">
                  <div className="flex flex-col">
                    <span className="text-xs font-black text-slate-800">{ing.name}</span>
                    <span className="text-[10px] font-bold text-slate-400">{Math.round(ing.calories * (totalWeight / (result.suggestedPortionSize || 200)))} kcal</span>
                  </div>
                  <button onClick={() => setActiveIngredients(activeIngredients.filter((_, idx) => idx !== i))} className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {showAdd && (
              <div className="bg-slate-50 p-6 rounded-[32px] border border-slate-200 space-y-3 animate-in fade-in zoom-in-95 duration-300">
                <input className="w-full bg-white border p-3 rounded-xl text-sm font-bold" placeholder="Ingredient Name" value={newItem.name} onChange={e => setNewItem({...newItem, name: e.target.value})} />
                <input type="number" className="w-full bg-white border p-3 rounded-xl text-sm" placeholder="Calorie Estimate" value={newItem.cals || ''} onChange={e => setNewItem({...newItem, cals: Number(e.target.value)})} />
                <button onClick={() => { setActiveIngredients([...activeIngredients, { name: newItem.name, calories: newItem.cals }]); setShowAdd(false); setNewItem({ name: '', cals: 0 }); }} className="w-full bg-slate-900 text-white py-3 rounded-xl font-black uppercase text-xs tracking-[0.2em]">Add to Analysis</button>
              </div>
            )}

            <button onClick={handleLog} className="w-full bg-emerald-500 text-white py-6 rounded-[28px] font-black uppercase tracking-widest shadow-2xl shadow-emerald-200 flex items-center justify-center gap-3 hover:scale-105 active:scale-95 transition-all">
              <Check className="w-6 h-6" /> Commit to Daily Log
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <h1 className="text-5xl font-black text-slate-800 font-display">Scan Meal</h1>
      <div className="border-4 border-dashed border-slate-200 rounded-[60px] p-24 flex flex-col items-center justify-center bg-white hover:border-emerald-500 group transition-all cursor-pointer relative h-[500px] overflow-hidden">
        <Camera className="w-24 h-24 text-slate-300 group-hover:text-emerald-500 transition-all mb-8" />
        <span className="text-xl font-black text-slate-800 tracking-tight">Click to Initialize Vision</span>
        <input type="file" accept="image/*" onChange={handleUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
      </div>
    </div>
  );
};

const HomeDashboard: React.FC = () => {
  const context = React.useContext(AppContext);
  const navigate = useNavigate();
  const [advice, setAdvice] = useState("AI is preparing your day...");
  const [suggestions, setSuggestions] = useState<string[]>([]);

  useEffect(() => {
    if (context?.profile.name) {
      getSmartAdvice([], context.profile).then(setAdvice);
      getFoodSuggestions(context.profile).then(setSuggestions);
    }
  }, [context?.profile]);

  if (!context?.profile.name) return (
    <div className="h-[70vh] flex flex-col items-center justify-center space-y-8 text-center max-w-lg mx-auto">
      <Zap className="w-20 h-20 text-emerald-500" />
      <h2 className="text-4xl font-black text-slate-800 font-display">Welcome to NutriMate</h2>
      <button onClick={() => navigate('/profile')} className="w-full bg-slate-900 text-white py-6 rounded-3xl font-black uppercase text-sm tracking-[0.2em]">Start Health Profile</button>
    </div>
  );

  // CRITICAL: Filter history for ONLY today
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todaysHistory = context.history.filter(meal => meal.timestamp >= todayStart.getTime());
  
  const consumed = todaysHistory.reduce((a, b) => a + b.calories, 0);
  const remaining = Math.max(0, context.dailyTarget - consumed);
  const percentage = Math.min(100, (consumed / context.dailyTarget) * 100);

  return (
    <div className="space-y-12 animate-in fade-in duration-700 pb-20">
      <div className="flex justify-between items-end">
        <h1 className="text-5xl font-black text-slate-800 font-display">Dashboard</h1>
        <div className="flex items-center gap-3 bg-white border px-5 py-3 rounded-full shadow-sm">
          <span className="text-xs font-black text-slate-800">{context.profile.name}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border p-8 rounded-[40px] shadow-sm">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Target Budget</span>
          <span className="text-5xl font-black text-slate-800 tracking-tighter">{context.dailyTarget}</span>
        </div>
        
        <div className="bg-emerald-500 text-white p-8 rounded-[40px] shadow-2xl relative overflow-hidden">
          <span className="text-[10px] font-black text-white/60 uppercase tracking-widest block mb-2">Consumed Today</span>
          <span className="text-5xl font-black tracking-tighter">{consumed}</span>
          <div className="absolute bottom-0 left-0 h-1 bg-white/30" style={{ width: `${percentage}%` }} />
        </div>

        <div className="bg-white border p-8 rounded-[40px] shadow-sm">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Remaining</span>
          <span className="text-5xl font-black text-slate-800 tracking-tighter">{remaining}</span>
        </div>
      </div>

      <div className="bg-slate-900 text-white p-10 rounded-[50px] flex items-center gap-8 shadow-2xl">
        <Zap className="w-12 h-12 text-emerald-400" />
        <p className="text-xl font-bold italic leading-relaxed text-slate-100">"{advice}"</p>
      </div>

      <div className="space-y-8">
        <h3 className="text-2xl font-black text-slate-800 font-display">Targeted Suggestions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {suggestions.map((s, i) => (
            <div key={i} className="bg-white border border-slate-100 p-8 rounded-[40px] hover:border-emerald-500 transition-all cursor-default shadow-sm group">
              <Utensils className="text-emerald-500 w-6 h-6 mb-6 group-hover:scale-110 transition-transform" />
              <h4 className="font-black text-slate-800 text-lg leading-tight">{s}</h4>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const HistoryPage: React.FC = () => {
  const context = React.useContext(AppContext);
  if (!context) return null;

  return (
    <div className="space-y-8 animate-in slide-in-from-left-10 duration-500 pb-20">
      <h1 className="text-4xl font-black text-slate-800 font-display">Log History</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {context.history.slice().reverse().map(meal => (
          <div key={meal.id} className="bg-white border rounded-[50px] overflow-hidden flex flex-col shadow-sm hover:shadow-2xl transition-all">
            <img src={meal.image} className="h-56 w-full object-cover" />
            <div className="p-10 flex justify-between items-center">
              <h3 className="text-2xl font-black text-slate-800 font-display">{meal.name}</h3>
              <div className="bg-emerald-500 text-white px-8 py-3 rounded-[24px] font-black">{meal.calories} kcal</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AppLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { path: '/', label: 'Home', icon: Home },
    { path: '/scan', label: 'Scan', icon: Camera },
    { path: '/history', label: 'History', icon: Clock },
    { path: '/profile', label: 'Profile', icon: User }
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <aside className="hidden lg:flex flex-col w-80 bg-slate-900 text-white p-12 sticky top-0 h-screen">
        <div className="flex items-center gap-3 mb-20 text-emerald-400" onClick={() => navigate('/')}>
          <Zap className="w-10 h-10" />
          <h1 className="text-4xl font-black font-display tracking-tighter text-white cursor-pointer">NutriMate</h1>
        </div>
        <nav className="space-y-6 flex-1">
          {navItems.map(item => (
            <button key={item.path} onClick={() => navigate(item.path)} className={`w-full flex items-center gap-6 px-8 py-5 rounded-[32px] font-black text-sm uppercase tracking-widest transition-all ${location.pathname === item.path ? 'bg-emerald-500 text-white shadow-2xl' : 'text-slate-500 hover:text-white hover:bg-white/5'}`}>
              <item.icon className="w-5 h-5" /> {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 p-6 lg:p-20 w-full overflow-y-auto bg-slate-50">
        <Routes>
          <Route path="/" element={<HomeDashboard />} />
          <Route path="/scan" element={<ScanPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </main>

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t px-10 py-6 flex justify-between items-center z-50 rounded-t-[45px] shadow-2xl">
        <Home onClick={() => navigate('/')} className={`w-7 h-7 ${location.pathname === '/' ? 'text-emerald-500' : 'text-slate-300'}`} />
        <div onClick={() => navigate('/scan')} className="bg-emerald-500 p-5 rounded-full -mt-16 border-[10px] border-slate-50 shadow-2xl"><Camera className="w-9 h-9 text-white" /></div>
        <User onClick={() => navigate('/profile')} className={`w-7 h-7 ${location.pathname === '/profile' ? 'text-emerald-500' : 'text-slate-300'}`} />
      </nav>
    </div>
  );
};

const App: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('nutrimate_v5_profile');
    return saved ? JSON.parse(saved) : { name: '', avatar: 'https://cdn-icons-png.flaticon.com/512/149/149071.png', age: 0, gender: 'male', height: 0, weight: 0, activityLevel: 'moderate', goal: 'maintain', healthIssues: [] };
  });
  const [history, setHistory] = useState<LoggedMeal[]>(() => {
    const saved = localStorage.getItem('nutrimate_v5_history');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => localStorage.setItem('nutrimate_v5_profile', JSON.stringify(profile)), [profile]);
  useEffect(() => localStorage.setItem('nutrimate_v5_history', JSON.stringify(history)), [history]);

  const dailyTarget = useMemo(() => {
    if (!profile.weight || !profile.height || !profile.age) return 2000;
    let bmr = (10 * profile.weight) + (6.25 * profile.height) - (5 * profile.age);
    bmr = profile.gender === 'male' ? bmr + 5 : bmr - 161;
    const tdee = bmr * ACTIVITY_MULTIPLIERS[profile.activityLevel];
    if (profile.goal === 'lose') return Math.round(tdee - 500);
    if (profile.goal === 'gain') return Math.round(tdee + 500);
    return Math.round(tdee);
  }, [profile]);

  return (
    <AppContext.Provider value={{ 
      profile, setProfile, dailyTarget, 
      history, logMeal: (m) => setHistory([...history, m]) 
    }}>
      <Router>
        <AppLayout />
      </Router>
    </AppContext.Provider>
  );
};

export default App;
