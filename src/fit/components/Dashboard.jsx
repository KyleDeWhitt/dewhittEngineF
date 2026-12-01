import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axiosInstance from '../api/axiosInstance';
import { useAuth } from '../context/AuthContext';
import { T, FONT, MARKER, Paper, MarkerTitle, Tape, Highlight } from '../theme';
import { FormCheckRecorder, FormCheckHistory } from '../movement/FormCheck';
import { Link } from 'react-router-dom';

const API_URL = import.meta.env.VITE_FIT_API_URL || 'http://localhost:3000';

// MET values from the 2011 Compendium of Physical Activities.
// Calories burned per minute = MET * 3.5 * bodyWeightKg / 200
// Strength: heavy compound lifts 6.0, general resistance 5.0, isolation/machine 3.5,
// vigorous bodyweight calisthenics 8.0, moderate bodyweight 3.8.
// `group` = muscle group (Strength only). `reps: true` = logged as sets x reps
// (every Strength exercise is reps-based automatically).
const STRENGTH = {
    Chest: [
        ['Bench Press', 5.0], ['Incline Bench Press', 5.0], ['Decline Bench Press', 5.0],
        ['Close-Grip Bench Press', 5.0], ['Dumbbell Bench Press', 5.0], ['Incline Dumbbell Press', 5.0],
        ['Dumbbell Fly', 3.5], ['Cable Crossover', 3.5], ['Pec Deck', 3.5],
        ['Machine Chest Press', 3.5], ['Push-ups', 3.8], ['Dips (chest)', 8.0],
    ],
    Back: [
        ['Deadlift', 6.0], ['Barbell Row', 5.0], ['Pendlay Row', 6.0], ['Dumbbell Row', 5.0],
        ['T-Bar Row', 5.0], ['Seated Cable Row', 3.5], ['Chest-Supported Row', 3.5],
        ['Pull-ups', 8.0], ['Chin-ups', 8.0], ['Lat Pulldown', 3.5], ['Straight-Arm Pulldown', 3.5],
        ['Inverted Row', 3.8], ['Rack Pull', 6.0], ['Back Extension', 3.5], ['Good Morning', 5.0],
    ],
    Shoulders: [
        ['Overhead Press', 5.0], ['Seated Dumbbell Press', 5.0], ['Arnold Press', 5.0],
        ['Push Press', 6.0], ['Machine Shoulder Press', 3.5], ['Lateral Raise', 3.5],
        ['Cable Lateral Raise', 3.5], ['Front Raise', 3.5], ['Rear Delt Fly', 3.5],
        ['Face Pull', 3.5], ['Upright Row', 3.5], ['Barbell Shrug', 3.5], ['Dumbbell Shrug', 3.5],
    ],
    Biceps: [
        ['Dumbbell Curls', 3.5], ['Barbell Curl', 3.5], ['EZ-Bar Curl', 3.5], ['Hammer Curl', 3.5],
        ['Incline Dumbbell Curl', 3.5], ['Preacher Curl', 3.5], ['Concentration Curl', 3.5],
        ['Cable Curl', 3.5], ['Spider Curl', 3.5],
    ],
    Triceps: [
        ['Tricep Pushdown', 3.5], ['Rope Pushdown', 3.5], ['Overhead Tricep Extension', 3.5],
        ['Skull Crushers', 3.5], ['Dips (triceps)', 8.0], ['Bench Dips', 3.8],
        ['Tricep Kickback', 3.5], ['Diamond Push-ups', 3.8],
    ],
    Forearms: [
        ['Wrist Curl', 3.5], ['Reverse Wrist Curl', 3.5], ['Reverse Curl', 3.5], ["Farmer's Carry", 6.0],
    ],
    Quads: [
        ['Barbell Squat', 5.0], ['Front Squat', 6.0], ['Goblet Squat', 5.0], ['Hack Squat', 5.0],
        ['Leg Press', 5.0], ['Bulgarian Split Squat', 5.0], ['Lunges', 5.0], ['Walking Lunges', 5.0],
        ['Step-ups', 5.0], ['Leg Extension', 3.5], ['Sissy Squat', 3.8], ['Pistol Squat', 8.0],
    ],
    'Hamstrings & Glutes': [
        ['Romanian Deadlift', 6.0], ['Stiff-Leg Deadlift', 6.0], ['Sumo Deadlift', 6.0],
        ['Trap Bar Deadlift', 6.0], ['Hip Thrust', 5.0], ['Glute Bridge', 3.8],
        ['Lying Leg Curl', 3.5], ['Seated Leg Curl', 3.5], ['Nordic Curl', 8.0],
        ['Cable Kickback', 3.5], ['Hip Abduction Machine', 3.5], ['Hip Adduction Machine', 3.5],
    ],
    Calves: [
        ['Standing Calf Raise', 3.5], ['Seated Calf Raise', 3.5], ['Leg Press Calf Raise', 3.5],
    ],
    'Olympic & Power': [
        ['Power Clean', 6.0], ['Hang Clean', 6.0], ['Clean and Jerk', 6.0], ['Snatch', 6.0],
        ['Thruster', 6.0], ['Box Jumps', 8.0], ['Sled Push', 8.0],
    ],
};

const EXERCISES = [
    ...Object.entries(STRENGTH).flatMap(([group, list]) =>
        list.map(([name, met]) => ({ name, met, cat: 'Strength', group }))),
    { name: 'Plank', met: 3.0, cat: 'Core' },
    { name: 'Side Plank', met: 3.0, cat: 'Core' },
    { name: 'Dead Hang', met: 3.0, cat: 'Core' },
    { name: 'Sit-ups', met: 3.8, cat: 'Core', reps: true },
    { name: 'Crunches', met: 3.8, cat: 'Core', reps: true },
    { name: 'Hanging Leg Raise', met: 3.8, cat: 'Core', reps: true },
    { name: 'Cable Crunch', met: 3.5, cat: 'Core', reps: true },
    { name: 'Ab Wheel Rollout', met: 3.8, cat: 'Core', reps: true },
    { name: 'Russian Twist', met: 3.8, cat: 'Core', reps: true },
    { name: 'Pallof Press', met: 3.5, cat: 'Core', reps: true },
    { name: 'Running (6 mph)', met: 9.8, cat: 'Cardio' },
    { name: 'Running (8 mph)', met: 11.8, cat: 'Cardio' },
    { name: 'Walking (brisk)', met: 4.3, cat: 'Cardio' },
    { name: 'Cycling (12–14 mph)', met: 8.0, cat: 'Cardio' },
    { name: 'Rowing (moderate)', met: 7.0, cat: 'Cardio' },
    { name: 'Jump Rope', met: 11.8, cat: 'Cardio' },
    { name: 'Stair Climber', met: 8.8, cat: 'Cardio' },
    { name: 'Elliptical', met: 5.0, cat: 'Cardio' },
    { name: 'Swimming (freestyle)', met: 5.8, cat: 'Cardio' },
    { name: 'Burpees', met: 8.0, cat: 'HIIT', reps: true },
    { name: 'Kettlebell Swings', met: 9.8, cat: 'HIIT', reps: true },
    { name: 'Boxing (bag)', met: 5.5, cat: 'HIIT' },
    { name: 'HIIT Circuit', met: 10.0, cat: 'HIIT' },
    { name: 'Yoga', met: 2.5, cat: 'Mobility' },
    { name: 'Pilates', met: 3.0, cat: 'Mobility' },
    { name: 'Stretching', met: 2.3, cat: 'Mobility' },
];

const CATEGORIES = ['Strength', 'Core', 'Cardio', 'HIIT', 'Mobility'];
const CATEGORY_COLOR = { Strength: '#d9544a', Core: '#b08d2f', Cardio: '#3f6fb5', HIIT: '#d9773f', Mobility: '#5f8f52' };

// Dropdown sections: Strength is split by muscle group, the rest by category.
const EXERCISE_GROUPS = [
    ...Object.keys(STRENGTH).map(g => ({ label: `Strength — ${g}`, items: EXERCISES.filter(e => e.group === g) })),
    ...CATEGORIES.filter(c => c !== 'Strength').map(c => ({ label: c, items: EXERCISES.filter(e => e.cat === c) })),
];

const weightToKg = (weight, unit) => (unit === 'metric' ? Number(weight) : Number(weight) * 0.453592);
const kcalPerMin = (met, weight, unit) => met * 3.5 * weightToKg(weight, unit) / 200;

const colorFor = (name) => {
    const ex = EXERCISES.find(e => e.name === name);
    return ex ? (CATEGORY_COLOR[ex.cat] || '#8c8171') : '#8c8171';
};

// Exercises recorded as sets x reps (everything else is duration-based)
const REPS_EXERCISES = new Set(EXERCISES.filter(e => e.cat === 'Strength' || e.reps).map(e => e.name));
const SECONDS_PER_SET = 45; // rough active time per working set for the MET baseline
const LIFT_DISTANCE = 0.6;      // average meters the bar travels per rep
const MUSCLE_EFFICIENCY = 0.22; // ~22% of energy burned becomes mechanical work
const KCAL_PER_JOULE = 1 / 4184;

const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const dmark = (color) => ({ width: 8, height: 8, borderRadius: 2, background: color, display: 'inline-block' });
const round10 = (n) => Math.round((Number(n) || 0) * 10) / 10;

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function monthLabel(year, month) {
    return new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase();
}

// Build a 7-column grid of date strings (null = blank leading/trailing)
function buildGrid(year, month) {
    const startDow = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const cells = [];
    for (let i = 0; i < startDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(`${year}-${pad(month)}-${pad(d)}`);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
}

function Cup({ filled, onClick }) {
    return (
        <button type="button" onClick={onClick} aria-label="water glass"
            style={{ width: 30, height: 40, border: `2px solid ${filled ? T.blue : T.ruled}`, borderRadius: '4px 4px 9px 9px', background: '#fffdf6', position: 'relative', overflow: 'hidden', cursor: 'pointer', padding: 0, flexShrink: 0 }}>
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: filled ? '100%' : '0%', background: 'rgba(63,111,181,0.35)', transition: 'height .15s ease' }} />
        </button>
    );
}

function WorkoutForm({ onSave, busy, weight, unit, initial, onCancel }) {
    const editing = !!initial;
    const defaultEx = initial?.type && EXERCISES.some(e => e.name === initial.type) ? initial.type : EXERCISES[0].name;
    const [exName, setExName] = useState(defaultEx);
    const [mins, setMins] = useState(initial && !initial.sets ? (initial.durationMinutes || 30) : 30);
    const [sets, setSets] = useState(initial?.sets || 3);
    const [reps, setReps] = useState(initial?.reps || 10);
    const [load, setLoad] = useState(initial?.load != null ? String(initial.load) : '');
    const ex = EXERCISES.find(e => e.name === exName) || EXERCISES[0];
    const isReps = REPS_EXERCISES.has(ex.name);
    const fallbackW = unit === 'metric' ? 70 : 154;
    const perMin = kcalPerMin(ex.met, weight || fallbackW, unit);
    const kg = weightToKg(weight || fallbackW, unit);
    const labelWeight = `${Math.round(weight || fallbackW)} ${unit === 'metric' ? 'kg' : 'lb'}`;

    const loadUnit = unit === 'metric' ? 'kg' : 'lb';
    let kcal, detail;
    if (isReps) {
        const minutes = (Number(sets) || 0) * (SECONDS_PER_SET / 60);
        let baseKcal = ex.met * 3.5 * kg / 200 * minutes;
        const loadKg = load ? (unit === 'metric' ? Number(load) : Number(load) * 0.453592) : 0;
        if (loadKg > 0) {
            const totalReps = (Number(sets) || 0) * (Number(reps) || 0);
            const mechanicalKcal = loadKg * totalReps * LIFT_DISTANCE * 9.81 * KCAL_PER_JOULE;
            baseKcal += mechanicalKcal / MUSCLE_EFFICIENCY;
        }
        kcal = Math.round(baseKcal);
        detail = `${Number(sets) || 0}\u00D7${Number(reps) || 0}${load ? ` @ ${load} ${loadUnit}` : ''}`;
    } else {
        kcal = Math.round(perMin * (Number(mins) || 0));
        detail = `${Number(mins) || 0} min`;
    }

    const inp = { width: '100%', padding: '6px 4px', background: '#fffdf6', border: 'none', borderBottom: `2px solid ${T.ruled}`, fontFamily: FONT, fontSize: '1rem', color: T.ink, boxSizing: 'border-box', outline: 'none' };
    const lbl = { fontFamily: FONT, fontSize: '0.78rem', color: T.pencil, marginBottom: 2 };

    const submit = () => {
        const payload = isReps
            ? { type: exName, sets: Number(sets), reps: Number(reps), load: load ? Number(load) : null, caloriesBurned: kcal }
            : { type: exName, durationMinutes: Number(mins), caloriesBurned: kcal };
        onSave(editing ? { ...payload, id: initial.id } : payload);
    };

    return (
        <div style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ flex: '1 1 200px', minWidth: 160 }}>
                    <div style={lbl}>Exercise</div>
                    <select value={exName} onChange={(e) => setExName(e.target.value)} style={inp}>
                        {EXERCISE_GROUPS.map(g => (
                            <optgroup key={g.label} label={g.label}>
                                {g.items.map(e => <option key={e.name} value={e.name}>{e.name}</option>)}
                            </optgroup>
                        ))}
                    </select>
                </div>
                {isReps ? (
                    <>
                        <div style={{ width: 64 }}>
                            <div style={lbl}>Sets</div>
                            <input type="number" value={sets} onChange={(e) => setSets(e.target.value)} style={inp} min="1" />
                        </div>
                        <div style={{ width: 64 }}>
                            <div style={lbl}>Reps</div>
                            <input type="number" value={reps} onChange={(e) => setReps(e.target.value)} style={inp} min="1" />
                        </div>
                        <div style={{ width: 80 }}>
                            <div style={lbl}>Load ({loadUnit})</div>
                            <input type="number" value={load} onChange={(e) => setLoad(e.target.value)} style={inp} min="0" placeholder="0" />
                        </div>
                    </>
                ) : (
                    <div style={{ width: 76 }}>
                        <div style={lbl}>Minutes</div>
                        <input type="number" value={mins} onChange={(e) => setMins(e.target.value)} style={inp} min="1" />
                    </div>
                )}
                <div style={{ minWidth: 96 }}>
                    <div style={lbl}>Burn</div>
                    <div style={{ ...inp, color: T.calorie, fontWeight: 700, whiteSpace: 'nowrap' }}>&asymp; {kcal} kcal</div>
                </div>
                <button type="button" disabled={busy} onClick={submit}
                    style={{ fontFamily: MARKER, fontSize: '0.8rem', background: T.sticky, border: `1px solid ${T.ruled}`, borderRadius: 6, padding: '10px 14px', cursor: 'pointer', color: T.ink, whiteSpace: 'nowrap' }}>
                    {busy ? '…' : (editing ? '\u2713 save' : '+ scribble it')}
                </button>
                {editing && onCancel && (
                    <button type="button" onClick={onCancel}
                        style={{ fontFamily: FONT, fontSize: '0.85rem', background: 'none', border: 'none', color: T.pencil, textDecoration: 'underline', cursor: 'pointer', padding: '10px 4px', whiteSpace: 'nowrap' }}>
                        cancel
                    </button>
                )}
            </div>
            <div style={{ fontFamily: FONT, fontSize: '0.75rem', color: T.pencil, marginTop: 6 }}>
                {ex.name} · MET {ex.met} · {detail}{isReps ? ` at ~${SECONDS_PER_SET}s/set` : ''} · {labelWeight}
            </div>
        </div>
    );
}

const COMMON_FOODS = [
    { name: 'Egg (1 large)', calories: 72, protein: 6.3, carbs: 0.4, fat: 4.8 },
    { name: 'Chicken Breast (100g)', calories: 165, protein: 31, carbs: 0, fat: 3.6 },
    { name: 'Beef 90% (100g)', calories: 176, protein: 20, carbs: 0, fat: 10 },
    { name: 'Salmon (100g)', calories: 208, protein: 20, carbs: 0, fat: 13 },
    { name: 'Oats (1/2 cup)', calories: 150, protein: 5, carbs: 27, fat: 2.5 },
    { name: 'Rice (1 cup)', calories: 205, protein: 4.3, carbs: 45, fat: 0.4 },
    { name: 'Sweet Potato (1)', calories: 103, protein: 2.3, carbs: 24, fat: 0.2 },
    { name: 'Broccoli (1 cup)', calories: 31, protein: 2.5, carbs: 6, fat: 0.3 },
    { name: 'Banana (1)', calories: 105, protein: 1.3, carbs: 27, fat: 0.4 },
    { name: 'Greek Yogurt (170g)', calories: 100, protein: 17, carbs: 6, fat: 0.7 },
    { name: 'Almonds (28g)', calories: 164, protein: 6, carbs: 6, fat: 14 },
    { name: 'Peanut Butter (2 tbsp)', calories: 188, protein: 8, carbs: 6, fat: 16 },
    { name: 'Whey (1 scoop)', calories: 120, protein: 24, carbs: 3, fat: 1.5 },
    { name: 'Apple (1)', calories: 95, protein: 0.5, carbs: 25, fat: 0.3 },
];

function FoodSection({ date, onChanged }) {
    const [foods, setFoods] = useState([]);
    const [totals, setTotals] = useState({ calories: 0, protein: 0, carbs: 0, fat: 0 });
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const [note, setNote] = useState('');
    const [form, setForm] = useState({ name: '', serving: '', calories: '', protein: '', carbs: '', fat: '' });
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const r = await axiosInstance.get(`${API_URL}/api/fitness/foods`, { params: { date } });
            setFoods(r.data.foods || []);
            setTotals(r.data.totals || { calories: 0, protein: 0, carbs: 0, fat: 0 });
        } catch (e) { console.error(e); }
    }, [date]);

    useEffect(() => { load(); }, [load]);

    const addFood = async (payload) => {
        if (!payload.name) return;
        setBusy(true);
        try {
            await axiosInstance.post(`${API_URL}/api/fitness/foods`, { ...payload, date });
            setForm({ name: '', serving: '', calories: '', protein: '', carbs: '', fat: '' });
            await load();
            onChanged && onChanged();
        } catch (e) { console.error(e); }
        finally { setBusy(false); }
    };

    const deleteFood = async (id) => {
        setBusy(true);
        try { await axiosInstance.delete(`${API_URL}/api/fitness/foods/${id}`); await load(); onChanged && onChanged(); }
        catch (e) { console.error(e); }
        finally { setBusy(false); }
    };

    const search = async () => {
        if (!query.trim()) return;
        setSearching(true); setNote('');
        try {
            const r = await axiosInstance.get(`${API_URL}/api/fitness/food-search`, { params: { q: query } });
            const found = r.data.results || [];
            setResults(found);
            const credit = { usda: 'USDA FoodData Central', openfoodfacts: 'Open Food Facts' }[r.data.source];
            if (r.data.error) setNote(r.data.error);
            else if (!found.length) setNote('No matches \u2014 try simpler words, or type it in below.');
            else if (credit) setNote(`Values per 100 g \u00B7 food data: ${credit}`);
        } catch (e) { setNote('Search failed \u2014 type macros manually.'); }
        finally { setSearching(false); }
    };

    const prefill = (r) => setForm({ name: r.name, serving: r.serving || '100 g', calories: String(r.calories ?? ''), protein: String(r.protein ?? ''), carbs: String(r.carbs ?? ''), fat: String(r.fat ?? '') });

    const inp = { width: '100%', padding: '6px 4px', background: '#fffdf6', border: 'none', borderBottom: `2px solid ${T.ruled}`, fontFamily: FONT, fontSize: '0.95rem', color: T.ink, boxSizing: 'border-box', outline: 'none' };
    const lbl = { fontFamily: FONT, fontSize: '0.75rem', color: T.pencil, marginBottom: 2 };

    return (
        <div style={{ marginTop: 8 }}>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 10, fontFamily: FONT, fontSize: '0.95rem' }}>
                <span style={{ color: T.pencil }}>Totals:</span>
                <span style={{ color: T.calorie, fontWeight: 700 }}>{totals.calories} kcal</span>
                <span style={{ color: T.inkSoft }}><strong style={{ color: '#d9544a' }}>P</strong> {totals.protein}g</span>
                <span style={{ color: T.inkSoft }}><strong style={{ color: T.blue }}>C</strong> {totals.carbs}g</span>
                <span style={{ color: T.inkSoft }}><strong style={{ color: '#d9773f' }}>F</strong> {totals.fat}g</span>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                <div style={{ flex: 1 }}>
                    <div style={lbl}>Search food (online)</div>
                    <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} placeholder="e.g. chicken breast" style={inp} />
                </div>
                <button type="button" onClick={search} disabled={searching} style={{ fontFamily: MARKER, fontSize: '0.8rem', background: T.sticky, border: `1px solid ${T.ruled}`, borderRadius: 6, padding: '8px 14px', cursor: 'pointer', color: T.ink, whiteSpace: 'nowrap' }}>{searching ? '…' : 'search'}</button>
            </div>
            {note && <div style={{ fontFamily: FONT, fontSize: '0.75rem', color: T.pencil, marginTop: 4 }}>{note}</div>}
            {results.length > 0 && (
                <div style={{ maxHeight: 160, overflowY: 'auto', border: `1px solid ${T.ruled}`, borderRadius: 6, marginTop: 8 }}>
                    {results.map((r, i) => (
                        <button key={i} type="button" onClick={() => prefill(r)} style={{ display: 'block', width: '100%', textAlign: 'left', background: '#fffdf6', border: 'none', borderBottom: `1px solid ${T.ruled}`, padding: '8px 10px', cursor: 'pointer', fontFamily: FONT, color: T.inkSoft, fontSize: '0.9rem' }}>
                            <span style={{ fontWeight: 700, color: T.ink }}>{r.name}</span>{' '}
                            <span style={{ color: T.pencil }}>· {r.calories} kcal · P{r.protein}/C{r.carbs}/F{r.fat}</span>
                        </button>
                    ))}
                </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {COMMON_FOODS.map((f, i) => (
                    <button key={i} type="button" onClick={() => prefill(f)} title={`${f.name} \u2014 ${f.calories} kcal`} style={{ fontFamily: FONT, fontSize: '0.78rem', background: '#fffdf6', border: `1px solid ${T.ruled}`, borderRadius: 50, padding: '4px 11px', cursor: 'pointer', color: T.inkSoft, whiteSpace: 'nowrap' }}>
                        {f.name}
                    </button>
                ))}
            </div>

            <form onSubmit={(e) => { e.preventDefault(); addFood({ name: form.name, serving: form.serving, calories: Number(form.calories) || 0, protein: Number(form.protein) || 0, carbs: Number(form.carbs) || 0, fat: Number(form.fat) || 0 }); }}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr)) auto', gap: 8, alignItems: 'flex-end', marginTop: 12 }}>
                <div style={{ gridColumn: '1 / -1' }}><div style={lbl}>Name</div><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Food" style={inp} /></div>
                <div><div style={lbl}>Kcal</div><input type="number" value={form.calories} onChange={(e) => setForm({ ...form, calories: e.target.value })} placeholder="0" style={inp} /></div>
                <div><div style={lbl}>Prot</div><input type="number" value={form.protein} onChange={(e) => setForm({ ...form, protein: e.target.value })} placeholder="0" style={inp} /></div>
                <div><div style={lbl}>Carbs</div><input type="number" value={form.carbs} onChange={(e) => setForm({ ...form, carbs: e.target.value })} placeholder="0" style={inp} /></div>
                <div><div style={lbl}>Fat</div><input type="number" value={form.fat} onChange={(e) => setForm({ ...form, fat: e.target.value })} placeholder="0" style={inp} /></div>
                <button type="submit" disabled={busy || !form.name} style={{ fontFamily: MARKER, fontSize: '0.8rem', background: T.sticky, border: `1px solid ${T.ruled}`, borderRadius: 6, padding: '9px 14px', cursor: 'pointer', color: T.ink, whiteSpace: 'nowrap' }}>{busy ? '…' : '+ add'}</button>
            </form>

            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {foods.length === 0 ? (
                    <div style={{ fontFamily: FONT, color: T.pencil, fontSize: '0.9rem' }}>no food logged yet &mdash; search, tap a common food, or type it in.</div>
                ) : foods.map((f) => (
                    <div key={f.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontFamily: FONT, color: T.inkSoft, fontSize: '0.95rem', padding: '4px 0', borderBottom: `1px dashed ${T.ruled}` }}>
                        <span style={{ flex: 1 }}>{f.name}{f.serving ? ` (${f.serving})` : ''} &mdash; {Math.round(f.calories)} kcal · P{round10(f.protein)}/C{round10(f.carbs)}/F{round10(f.fat)}</span>
                        <button type="button" onClick={() => deleteFood(f.id)} style={{ fontFamily: FONT, fontSize: '0.9rem', background: 'none', border: 'none', color: T.margin, cursor: 'pointer', padding: 2, flexShrink: 0 }}>&#10005;</button>
                    </div>
                ))}
            </div>
        </div>
    );
}

function RecordsSection({ unit }) {
    const [prs, setPrs] = useState([]);
    useEffect(() => {
        (async () => {
            try {
                const r = await axiosInstance.get(`${API_URL}/api/fitness/prs`);
                setPrs(r.data.prs || []);
            } catch (e) { console.error(e); }
        })();
    }, []);
    if (!prs.length) return null;
    const u = unit === 'metric' ? 'kg' : 'lb';
    return (
        <Paper style={{ padding: '22px 26px', marginTop: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
                <MarkerTitle style={{ fontSize: '1.2rem' }}><Highlight color={T.highYellow} style={{ padding: '0 6px' }}>&#9733; Personal Records</Highlight></MarkerTitle>
                <span style={{ fontFamily: FONT, fontSize: '0.72rem', color: T.pencil }}>estimated 1-rep max (Epley)</span>
            </div>
            <div style={{ marginTop: 4 }}>
                {prs.slice(0, 8).map((p) => {
                    const recent = (Date.now() - new Date(p.date + 'T00:00:00').getTime()) < 7 * 86400000;
                    return (
                        <div key={p.exercise} style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', padding: '8px 0', borderBottom: `1px dashed ${T.ruled}`, fontFamily: FONT, fontSize: '0.95rem' }}>
                            <span style={{ flex: 1, fontWeight: 700, color: T.ink }}>{p.exercise}</span>
                            <span style={{ color: T.inkSoft }}>{p.load} {u} &times; {p.reps}</span>
                            <span style={{ color: T.calorie, fontWeight: 700 }}>&rarr; est. {Math.round(p.e1rm)} {u} 1RM</span>
                            <span style={{ color: T.pencil, fontSize: '0.8rem', minWidth: 44, textAlign: 'right' }}>{new Date(p.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                            {recent && <span style={{ fontFamily: MARKER, fontSize: '0.7rem', color: '#7a1f1f', background: T.highPink, borderRadius: 4, padding: '1px 6px' }}>NEW</span>}
                        </div>
                    );
                })}
            </div>
        </Paper>
    );
}

// ── Calendar helpers ───────────────────────────────────────────────────────
const ymKey = (dateStr) => dateStr.slice(0, 7); // "YYYY-MM"
const addDays = (dateStr, n) => {
    const d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
// Sunday-to-Saturday week containing dateStr
const weekOf = (dateStr) => {
    const dow = new Date(dateStr + 'T00:00:00').getDay();
    const start = addDays(dateStr, -dow);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};
const fetchMonth = async (y, m) => (await axiosInstance.get(`${API_URL}/api/fitness/calendar`, { params: { year: y, month: m } })).data.days || [];
const fetchStreak = async () => {
    const r = await axiosInstance.get(`${API_URL}/api/fitness/streak`);
    return { current: r.data.current || 0, best: r.data.best || 0 };
};
const fetchMyClips = async () => (await axiosInstance.get('/api/movement/clips')).data.clips || [];

const readStored = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const writeStored = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private mode */ } };

function DayCell({ date, data, selected, today, compact, onClick }) {
    return (
        <button type="button" onClick={onClick} aria-pressed={selected} aria-label={new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            style={{
                minHeight: compact ? 58 : 74, borderRadius: 6, padding: '5px 2px', cursor: 'pointer', textAlign: 'center',
                background: selected ? T.highPink : (today ? T.highYellow : '#fffdf8'),
                border: selected ? `2px solid ${T.margin}` : `1px solid ${T.ruled}`,
                display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0,
            }}>
            <span style={{ fontFamily: FONT, fontSize: '1.1rem', fontWeight: 700, color: T.ink }}>{Number(date.slice(8, 10))}</span>
            <span style={{ display: 'flex', gap: 3, marginTop: 5, height: 8 }}>
                {data?.workoutCount > 0 && <i style={dmark('#d9544a')} />}
                {data?.waterGlasses > 0 && <i style={dmark(T.blue)} />}
                {data?.sleepHours > 0 && <i style={dmark(T.sleep)} />}
                {data?.caloriesConsumed > 0 && <i style={dmark(T.calorie)} />}
            </span>
        </button>
    );
}

/** Week strip by default; expands to the full month. Picking a day in month view folds it back. */
function CalendarCard({ daysByDate, selectedDate, onSelect, monthView, setMonthView, viewYM, setViewYM }) {
    const today = todayStr();
    const week = weekOf(selectedDate);
    const [vy, vm] = viewYM;
    const grid = useMemo(() => buildGrid(vy, vm), [vy, vm]);
    const label = monthView ? monthLabel(vy, vm) : monthLabel(Number(selectedDate.slice(0, 4)), Number(selectedDate.slice(5, 7)));

    const step = (delta) => {
        if (monthView) {
            let m = vm + delta, y = vy;
            if (m < 1) { m = 12; y -= 1; }
            if (m > 12) { m = 1; y += 1; }
            setViewYM([y, m]);
        } else {
            onSelect(addDays(selectedDate, delta * 7));
        }
    };
    const toggle = () => {
        if (!monthView) setViewYM([Number(selectedDate.slice(0, 4)), Number(selectedDate.slice(5, 7))]);
        setMonthView(!monthView);
    };
    const arrow = { width: 34, height: 34, borderRadius: '50%', border: `2px solid ${T.ruled}`, background: '#fffdf6', cursor: 'pointer', fontSize: '0.8rem', color: T.ink, flexShrink: 0 };
    const linkBtn = { fontFamily: FONT, background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.92rem', padding: '4px 4px' };

    return (
        <Paper lined={false} style={{ padding: '14px 14px 12px', marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                <Tape rotate={-2}>{label}</Tape>
                <span style={{ flex: 1 }} />
                <button type="button" style={arrow} onClick={() => step(-1)} aria-label={monthView ? 'Previous month' : 'Previous week'}>{'◀'}</button>
                <button type="button" style={arrow} onClick={() => step(1)} aria-label={monthView ? 'Next month' : 'Next week'}>{'▶'}</button>
                <button type="button" onClick={() => { onSelect(today); setViewYM([Number(today.slice(0, 4)), Number(today.slice(5, 7))]); }}
                    style={{ ...linkBtn, borderBottom: '2px dashed #d9544a', color: '#d9544a' }}>today</button>
                <button type="button" onClick={toggle} style={{ ...linkBtn, color: T.blue, textDecoration: 'underline' }}>{monthView ? 'week ▴' : 'month ▾'}</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5, marginBottom: 5 }}>
                {DOW.map(d => <div key={d} style={{ textAlign: 'center', fontFamily: MARKER, fontSize: '0.7rem', color: T.pencil }}>{d}</div>)}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5 }}>
                {monthView
                    ? grid.map((date, idx) => (date
                        ? <DayCell key={date} date={date} data={daysByDate[date]} selected={date === selectedDate} today={date === today} onClick={() => { onSelect(date); setMonthView(false); }} />
                        : <div key={`b${idx}`} />))
                    : week.map(date => <DayCell key={date} compact date={date} data={daysByDate[date]} selected={date === selectedDate} today={date === today} onClick={() => onSelect(date)} />)}
            </div>
            <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginTop: 10, fontSize: '0.75rem', color: T.pencil, flexWrap: 'wrap', fontFamily: FONT }}>
                <span><i style={dmark('#d9544a')} /> workout</span>
                <span><i style={dmark(T.calorie)} /> food</span>
                <span><i style={dmark(T.blue)} /> h2o</span>
                <span><i style={dmark(T.sleep)} /> sleep</span>
            </div>
        </Paper>
    );
}

/**
 * Water, sleep and notes for one day, saved automatically a moment after each change
 * (and right away if the app is closed or another day is picked).
 * Mounted with key={date} so each day starts from the saved values.
 */
function DayExtras({ date, initial, onSaved }) {
    const [water, setWater] = useState(initial.water);
    const [sleep, setSleep] = useState(initial.sleep);
    const [notes, setNotes] = useState(initial.notes);
    const [status, setStatus] = useState(''); // '' | 'pending' | 'saving' | 'saved' | 'error'
    const latest = useRef({ water: initial.water, sleep: initial.sleep, notes: initial.notes });
    const dirty = useRef(false);
    const timer = useRef(null);
    const onSavedRef = useRef(onSaved);
    useEffect(() => { onSavedRef.current = onSaved; }, [onSaved]);

    const save = useCallback(async () => {
        clearTimeout(timer.current);
        if (!dirty.current) return;
        dirty.current = false;
        const v = latest.current;
        const body = { date, waterGlasses: v.water, sleepHours: v.sleep ? Number(v.sleep) : 0, notes: v.notes };
        setStatus('saving');
        try {
            await axiosInstance.put(`${API_URL}/api/fitness/log`, body);
            if (!dirty.current) setStatus('saved');
            onSavedRef.current(date, { waterGlasses: body.waterGlasses, sleepHours: body.sleepHours, notes: body.notes });
        } catch (e) {
            console.error(e);
            dirty.current = true;
            setStatus('error');
        }
    }, [date]);

    const change = (field, value, delay) => {
        latest.current = { ...latest.current, [field]: value };
        dirty.current = true;
        setStatus('pending');
        clearTimeout(timer.current);
        timer.current = setTimeout(save, delay);
    };

    // Save immediately when the app goes to the background or this day is swapped out
    useEffect(() => {
        const onHide = () => { if (document.visibilityState === 'hidden') save(); };
        document.addEventListener('visibilitychange', onHide);
        return () => { document.removeEventListener('visibilitychange', onHide); save(); };
    }, [save]);

    const statusText = { pending: 'editing…', saving: 'saving…', saved: '✓ saved', error: 'not saved' }[status] || '';

    return (
        <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                <MarkerTitle style={{ fontSize: '1.2rem' }}>Recovery</MarkerTitle>
                <span style={{ flex: 1 }} />
                <span role="status" style={{ fontFamily: FONT, fontSize: '0.8rem', color: status === 'error' ? T.margin : T.pencil }}>
                    {statusText}
                    {status === 'error' && <button type="button" onClick={() => { dirty.current = true; save(); }} style={{ fontFamily: FONT, fontSize: '0.8rem', background: 'none', border: 'none', color: T.blue, textDecoration: 'underline', cursor: 'pointer' }}>retry</button>}
                </span>
            </div>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 8 }}>
                <div>
                    <div style={{ fontFamily: FONT, fontSize: '0.8rem', color: T.pencil, marginBottom: 6 }}>water · {water}/8 glasses</div>
                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                        {Array.from({ length: 8 }).map((_, i) => (
                            <Cup key={i} filled={i < water} onClick={() => { const v = water === i + 1 ? i : i + 1; setWater(v); change('water', v, 500); }} />
                        ))}
                    </div>
                </div>
                <div style={{ width: 110 }}>
                    <div style={{ fontFamily: FONT, fontSize: '0.8rem', color: T.pencil }}>sleep (hours)</div>
                    <input type="number" step="0.5" min="0" max="24" inputMode="decimal" value={sleep} placeholder="0"
                        onChange={(e) => { setSleep(e.target.value); change('sleep', e.target.value, 900); }}
                        style={{ width: '100%', marginTop: 4, background: 'transparent', border: 'none', borderBottom: `2px solid ${T.ruled}`, fontFamily: FONT, fontSize: '1.15rem', color: T.ink, outline: 'none' }} />
                </div>
            </div>
            <div style={{ marginTop: 18 }}>
                <MarkerTitle style={{ fontSize: '1rem' }}>Notes</MarkerTitle>
                <textarea rows={3} value={notes} onChange={(e) => { setNotes(e.target.value); change('notes', e.target.value, 1200); }} placeholder="how'd the day go? soreness, energy, wins..."
                    style={{ width: '100%', marginTop: 8, background: 'rgba(255,255,255,0.35)', border: `1px dashed ${T.ruled}`, borderRadius: 6, fontFamily: FONT, fontSize: '1.05rem', color: T.ink, resize: 'vertical', outline: 'none', padding: '10px', boxSizing: 'border-box', lineHeight: 1.5 }} />
            </div>
        </div>
    );
}

function Dashboard() {
    const { user, logout } = useAuth();
    const [selectedDate, setSelectedDate] = useState(todayStr);
    const [monthView, setMonthView] = useState(false);
    const [viewYM, setViewYM] = useState(() => { const t = todayStr(); return [Number(t.slice(0, 4)), Number(t.slice(5, 7))]; });
    const [daysByDate, setDaysByDate] = useState({});
    const [loadedMonths, setLoadedMonths] = useState({});
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [workoutVersion, setWorkoutVersion] = useState(0);
    const [streak, setStreak] = useState({ current: 0, best: 0 });
    const [clips, setClips] = useState([]);
    const [recorder, setRecorder] = useState(null); // { exercise, n } while the form-check recorder is open
    const seenKey = `fitCoachSeen:${user?.id ?? 'me'}`;
    const [seenAt, setSeenAt] = useState(() => Number(readStored(seenKey, '0')) || 0);
    const historyRef = useRef(null);
    const recorderRef = useRef(null);

    const mergeDays = useCallback((list, key) => {
        setDaysByDate(prev => { const next = { ...prev }; list.forEach(d => { next[d.date] = d; }); return next; });
        setLoadedMonths(prev => (prev[key] ? prev : { ...prev, [key]: true }));
    }, []);

    // Months on screen: the selected week (may span two months), or the month being browsed
    const visibleMonths = useMemo(() => {
        const keys = monthView ? [`${viewYM[0]}-${pad(viewYM[1])}`] : weekOf(selectedDate).map(ymKey);
        keys.push(ymKey(selectedDate));
        return [...new Set(keys)].sort();
    }, [monthView, viewYM, selectedDate]);
    const visibleKey = visibleMonths.join(',');

    useEffect(() => {
        let cancelled = false;
        visibleKey.split(',').forEach(key => {
            fetchMonth(Number(key.slice(0, 4)), Number(key.slice(5, 7)))
                .then(list => { if (!cancelled) { mergeDays(list, key); setError(''); } })
                .catch(e => { console.error(e); if (!cancelled) setError('Could not load your journal.'); });
        });
        return () => { cancelled = true; };
    }, [visibleKey, mergeDays]);

    useEffect(() => {
        let cancelled = false;
        axiosInstance.get(`${API_URL}/api/fitness/overview`)
            .then(r => { if (!cancelled) setProfile(r.data.profile); })
            .catch(e => console.error(e))
            .finally(() => { if (!cancelled) setLoading(false); });
        fetchStreak().then(s => { if (!cancelled) setStreak(s); }).catch(e => console.error(e));
        fetchMyClips().then(c => { if (!cancelled) setClips(c); }).catch(e => console.error(e));
        return () => { cancelled = true; };
    }, []);

    const loadStreak = async () => { try { setStreak(await fetchStreak()); } catch (e) { console.error(e); } };
    const reloadClips = async () => { try { setClips(await fetchMyClips()); } catch (e) { console.error(e); } };

    // Re-read the selected day's month after something on it changed
    const refresh = async () => {
        const key = ymKey(selectedDate);
        try { mergeDays(await fetchMonth(Number(key.slice(0, 4)), Number(key.slice(5, 7))), key); } catch (e) { console.error(e); }
        await loadStreak();
    };

    const onDaySaved = useCallback((date, values) => {
        setDaysByDate(prev => ({ ...prev, [date]: { ...(prev[date] || { date, workouts: [], workoutCount: 0, caloriesConsumed: 0 }), ...values } }));
        fetchStreak().then(setStreak).catch(e => console.error(e));
    }, []);

    const selectDay = (date) => { setSelectedDate(date); setEditingId(null); setRecorder(null); };

    const logWorkout = async (w) => {
        setBusy(true);
        try { await axiosInstance.post(`${API_URL}/api/fitness/workouts`, { ...w, date: selectedDate }); await refresh(); setWorkoutVersion(v => v + 1); }
        catch (e) { console.error(e); }
        finally { setBusy(false); }
    };

    const updateWorkout = async (w) => {
        setBusy(true);
        try {
            const { id, ...body } = w;
            await axiosInstance.put(`${API_URL}/api/fitness/workouts/${id}`, body);
            setEditingId(null);
            await refresh();
            setWorkoutVersion(v => v + 1);
        } catch (e) { console.error(e); }
        finally { setBusy(false); }
    };

    const deleteWorkout = async (id) => {
        if (!window.confirm('Tear this workout out of the journal?')) return;
        setBusy(true);
        try { await axiosInstance.delete(`${API_URL}/api/fitness/workouts/${id}`); await refresh(); setWorkoutVersion(v => v + 1); }
        catch (e) { console.error(e); }
        finally { setBusy(false); }
    };

    const openRecorder = (exercise) => {
        setRecorder(r => ({ exercise, n: (r?.n || 0) + 1 }));
        setTimeout(() => recorderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
    };

    const deleteClip = async (id) => {
        if (!window.confirm('Delete this clip? Your coach will no longer see it.')) return;
        try { await axiosInstance.delete(`/api/movement/clips/${id}`); await reloadClips(); }
        catch (e) { console.error(e); }
    };

    const markSeen = () => { const now = Date.now(); setSeenAt(now); writeStored(seenKey, String(now)); };
    const unseen = clips.filter(c => c.status === 'reviewed' && c.coachNote && c.reviewedAt && new Date(c.reviewedAt).getTime() > seenAt).length;
    const goToCoachNotes = () => {
        historyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        markSeen();
    };

    const sel = daysByDate[selectedDate] || {};
    const dayLoaded = !!loadedMonths[ymKey(selectedDate)];
    const selLabel = new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    const eaten = sel.caloriesConsumed || 0;
    const burned = (sel.workouts || []).reduce((s, w) => s + (Number(w.caloriesBurned) || 0), 0);
    const allowance = profile?.calorieTarget;
    // The allowance already includes the exercise the user's activity level assumes, so
    // only workouts beyond that add to the day (otherwise exercise is counted twice).
    const exerciseBuiltIn = profile?.exerciseBuiltIn || 0;
    const extraBurn = Math.max(0, burned - exerciseBuiltIn);
    const remaining = allowance != null ? allowance - eaten + extraBurn : null;
    const goalLabel = { lose: 'lose fat', build: 'build muscle', maintain: 'maintain', endurance: 'endurance' }[profile?.goalType] || '';
    const lastLift = [...(sel.workouts || [])].reverse().find(w => REPS_EXERCISES.has(w.type))?.type || 'Barbell Squat';
    const smallLink = { fontFamily: FONT, fontSize: '0.85rem', background: 'none', border: 'none', color: T.blue, cursor: 'pointer', textDecoration: 'underline', padding: 2, flexShrink: 0 };

    if (loading) {
        return (
            <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#28221b', color: '#efe6d2', fontFamily: FONT, fontSize: '1.2rem' }}>
                Opening your journal&hellip;
            </div>
        );
    }

    return (
        <div style={{ minHeight: '100vh', width: '100%', background: 'radial-gradient(1200px 700px at 50% -10%, #332a20, #211b15)', color: T.ink, fontFamily: FONT, padding: '20px 12px 60px', boxSizing: 'border-box' }}>
            <div style={{ maxWidth: 1080, margin: '0 auto' }}>

                {/* HEADER */}
                <Paper lined={false} style={{ padding: '16px 22px', marginBottom: 14 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                        <div>
                            <div style={{ position: 'relative', display: 'inline-block' }}>
                                <MarkerTitle style={{ fontSize: 'clamp(1.5rem, 4vw, 2.2rem)' }}>My Lift Journal</MarkerTitle>
                                <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 12, background: T.highYellow, opacity: 0.75, zIndex: -1 }} />
                            </div>
                            <div style={{ color: T.pencil, fontSize: '0.92rem', marginTop: 6 }}>
                                {user?.first_name ? `Hey ${user.first_name} — ` : ''}
                                {profile?.goalType ? `goal: ${profile.goalType} · keep showing up.` : 'log it, own it, rack it up.'}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
                                <span style={{ fontFamily: MARKER, fontSize: '0.85rem', background: T.highYellow, padding: '3px 10px', borderRadius: 4, color: T.ink }}>
                                    {streak.current > 0 ? `★ ${streak.current}-day streak` : '★ start your streak'}
                                </span>
                                {streak.best > 0 && <span style={{ fontFamily: FONT, fontSize: '0.75rem', color: T.pencil }}>best: {streak.best} days</span>}
                                {unseen > 0 && (
                                    <button type="button" onClick={goToCoachNotes}
                                        style={{ fontFamily: MARKER, fontSize: '0.8rem', background: T.highPink, border: `1px solid ${T.margin}`, borderRadius: 4, padding: '3px 10px', color: '#7a1f1f', cursor: 'pointer' }}>
                                        {'✉'} coach replied{unseen > 1 ? ` (${unseen})` : ''}
                                    </button>
                                )}
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {user?.role === 'admin' && (
                                <Link to="/fit/coach" style={{ fontFamily: MARKER, fontSize: '0.8rem', background: T.highPink, border: `1px solid ${T.ruled}`, borderRadius: 6, padding: '6px 10px', color: T.ink, textDecoration: 'none', whiteSpace: 'nowrap' }}>coach dashboard</Link>
                            )}
                            <button onClick={logout} style={{ fontFamily: FONT, background: 'none', border: 'none', color: T.pencil, cursor: 'pointer', fontSize: '0.9rem', textDecoration: 'underline', padding: '4px 6px' }}>sign out</button>
                        </div>
                    </div>
                </Paper>

                {error && <div style={{ fontFamily: FONT, color: '#f0a49c', margin: '0 0 12px' }}>{error}</div>}

                {/* CALENDAR */}
                <CalendarCard daysByDate={daysByDate} selectedDate={selectedDate} onSelect={selectDay}
                    monthView={monthView} setMonthView={setMonthView} viewYM={viewYM} setViewYM={setViewYM} />

                {/* THE DAY */}
                <Paper margin style={{ padding: '22px 20px 26px 58px' }}>
                    <Tape rotate={2}>{selLabel.toUpperCase()}</Tape>

                    {/* ENERGY BALANCE */}
                    <div style={{ marginTop: 14, padding: '12px 14px', background: 'rgba(255,255,255,0.35)', border: `1px dashed ${T.ruled}`, borderRadius: 8 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 24px', alignItems: 'flex-start', fontFamily: FONT }}>
                            <div>
                                <div style={{ fontSize: '0.68rem', letterSpacing: '0.08em', color: T.pencil, fontWeight: 700 }}>EATEN</div>
                                <div style={{ fontSize: '1.35rem', fontWeight: 700, color: T.calorie }}>{eaten.toLocaleString()}<span style={{ fontSize: '0.8rem', color: T.pencil, fontWeight: 400 }}> kcal</span></div>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.68rem', letterSpacing: '0.08em', color: T.pencil, fontWeight: 700 }}>BURNED</div>
                                <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#2f9e44' }}>&minus;{burned.toLocaleString()}<span style={{ fontSize: '0.8rem', color: T.pencil, fontWeight: 400 }}> kcal</span></div>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.68rem', letterSpacing: '0.08em', color: T.pencil, fontWeight: 700 }}>ALLOWANCE</div>
                                <div style={{ fontSize: '1.35rem', fontWeight: 700, color: T.ink }}>{allowance != null ? allowance.toLocaleString() : '—'}<span style={{ fontSize: '0.8rem', color: T.pencil, fontWeight: 400 }}> kcal</span></div>
                            </div>
                        </div>
                        <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px solid ${T.ruled}`, fontFamily: FONT, fontSize: '1.05rem' }}>
                            {allowance == null ? (
                                <span style={{ color: T.inkSoft }}>set your goal to see your daily allowance. <Link to="/fit/setup-profile" style={{ color: T.blue }}>set it &rarr;</Link></span>
                            ) : remaining >= 0 ? (
                                <span style={{ color: T.inkSoft }}>net <strong style={{ color: '#15803d' }}>{remaining.toLocaleString()} kcal remaining</strong> &mdash; {goalLabel ? `on track to ${goalLabel}` : 'on track'}</span>
                            ) : (
                                <span style={{ color: T.inkSoft }}>net <strong style={{ color: T.margin }}>{(-remaining).toLocaleString()} kcal over</strong> allowance &mdash; {goalLabel ? `slowing ${goalLabel}` : 'over target'}</span>
                            )}
                            {allowance != null && burned > 0 && exerciseBuiltIn > 0 && (
                                <div style={{ fontSize: '0.8rem', color: T.pencil, marginTop: 4 }}>
                                    your allowance already counts ~{exerciseBuiltIn.toLocaleString()} kcal/day of exercise for your activity level, so only burn beyond that adds back{extraBurn > 0 ? ` (+${extraBurn.toLocaleString()} today)` : ''}.
                                </div>
                            )}
                        </div>
                    </div>

                    {/* FOOD + WORKOUT: side by side on wide screens, food first on phones */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: '22px 32px', marginTop: 20 }}>
                        <section>
                            <MarkerTitle style={{ fontSize: '1.2rem' }}>Food</MarkerTitle>
                            <FoodSection date={selectedDate} onChanged={refresh} />
                        </section>

                        <section>
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                                <MarkerTitle style={{ fontSize: '1.2rem' }}>Workout</MarkerTitle>
                                <span style={{ flex: 1 }} />
                                {!recorder && <button type="button" onClick={() => openRecorder(lastLift)} style={smallLink}>{'📹'} film a set</button>}
                            </div>
                            <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
                                {sel.workouts?.length ? sel.workouts.map((w) => (
                                    <li key={w.id} style={{ padding: '6px 0', borderBottom: `1px dashed ${T.ruled}` }}>
                                        {editingId === w.id ? (
                                            <WorkoutForm onSave={updateWorkout} initial={w} onCancel={() => setEditingId(null)} busy={busy} weight={profile?.currentWeight} unit={profile?.unit} />
                                        ) : (
                                            <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontFamily: FONT, fontSize: '1.05rem', color: T.inkSoft, flexWrap: 'wrap' }}>
                                                <span style={{ color: colorFor(w.type), fontWeight: 700, flexShrink: 0 }}>&bull;</span>
                                                <span style={{ flex: 1, minWidth: 150 }}>{w.type} &mdash; {w.sets ? `${w.sets}×${w.reps}${w.load ? ` @ ${Math.round(w.load)} ${profile?.unit === 'metric' ? 'kg' : 'lb'}` : ''}` : `${w.durationMinutes} min`} &mdash; {w.caloriesBurned} kcal</span>
                                                {REPS_EXERCISES.has(w.type) && (
                                                    <button type="button" onClick={() => openRecorder(w.type)} title="Film this lift and send it to your coach"
                                                        style={{ fontFamily: FONT, fontSize: '0.8rem', background: '#fffdf6', border: `1px solid ${T.ruled}`, borderRadius: 50, padding: '2px 9px', color: T.ink, cursor: 'pointer', flexShrink: 0 }}>check form</button>
                                                )}
                                                <button type="button" onClick={() => setEditingId(w.id)} style={{ ...smallLink, fontSize: '0.8rem' }}>edit</button>
                                                <button type="button" onClick={() => deleteWorkout(w.id)} aria-label="Delete workout" style={{ fontFamily: FONT, fontSize: '0.9rem', background: 'none', border: 'none', color: T.margin, cursor: 'pointer', padding: 2, flexShrink: 0 }}>&#10005;</button>
                                            </div>
                                        )}
                                    </li>
                                )) : (
                                    <li style={{ fontFamily: FONT, color: T.pencil, fontSize: '0.95rem' }}>nothing logged &mdash; add a session below, then tap &ldquo;check form&rdquo; on a lift to send it to your coach.</li>
                                )}
                            </ul>
                            <div ref={recorderRef}>
                                {recorder && (
                                    <FormCheckRecorder key={recorder.n} exerciseGroups={EXERCISE_GROUPS} initialExercise={recorder.exercise} date={selectedDate}
                                        onSent={reloadClips} onClose={() => setRecorder(null)} />
                                )}
                            </div>
                            <WorkoutForm onSave={logWorkout} busy={busy} weight={profile?.currentWeight} unit={profile?.unit} />
                        </section>
                    </div>

                    <div style={{ borderTop: `2px dashed ${T.ruled}`, margin: '22px 0 18px' }} />

                    {/* RECOVERY + NOTES (autosaved) */}
                    {dayLoaded ? (
                        <DayExtras key={selectedDate} date={selectedDate} onSaved={onDaySaved}
                            initial={{ water: sel.waterGlasses || 0, sleep: sel.sleepHours ? String(sel.sleepHours) : '', notes: sel.notes || '' }} />
                    ) : (
                        <div style={{ fontFamily: FONT, color: T.pencil }}>loading this day&hellip;</div>
                    )}
                </Paper>

                {/* FORM CHECKS + COACH NOTES */}
                {clips.length > 0 && (
                    <div ref={historyRef} style={{ scrollMarginTop: 12 }}>
                        <Paper style={{ padding: '22px 26px', marginTop: 22 }}>
                            <MarkerTitle style={{ fontSize: '1.2rem' }}>Form checks &amp; coach notes</MarkerTitle>
                            <FormCheckHistory clips={clips} seenAt={seenAt} onDelete={deleteClip} onMarkSeen={markSeen} />
                        </Paper>
                    </div>
                )}

                <RecordsSection unit={profile?.unit} key={workoutVersion} />
            </div>
        </div>
    );
}

export default Dashboard;
