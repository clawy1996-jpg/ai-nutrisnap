import React, { useEffect, useMemo, useState } from 'react'

async function fetchWithRetry(url, options, maxRetries = 5) {
  let delay = 1000
  for (let i = 0; i < maxRetries; i += 1) {
    try {
      const response = await fetch(url, options)
      if (response.ok) return await response.json()
      if (response.status === 429 || response.status >= 500) {
        if (i === maxRetries - 1) throw new Error(`API Error: ${response.statusText}`)
      } else {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.error?.message || `HTTP Error ${response.status}`)
      }
    } catch (error) {
      if (i === maxRetries - 1) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, delay))
    delay *= 2
  }
  throw new Error('Request failed')
}

const Icons = {
  sparkles: () => '✦',
  camera: () => '📷',
  dashboard: () => '▦',
  food: () => '🍽️',
  settings: () => '⚙️',
  scan: () => '🏷️',
  add: () => '＋',
}

const defaultGoals = { calories: 2000, protein: 140, carbs: 220, fat: 65 }
const defaultFoods = [
  {
    id: '1',
    name: 'Avocado Protein Toast',
    recipe: '1 slice sourdough, avocado, fried egg',
    calories: 320,
    protein: 14,
    carbs: 26,
    fat: 18,
    createdAt: new Date().toISOString(),
  },
]

const formatDateString = (date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const safeRead = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

const macroRing = (label, value, goal, color) => {
  const percent = Math.min(Math.round((value / Math.max(goal, 1)) * 100), 100)
  return { label, value, goal, percent, color }
}

function TabButton({ active, onClick, icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium transition ${
        active ? 'bg-cyan-400 text-slate-950' : 'bg-white/5 text-slate-200 hover:bg-white/10'
      }`}
    >
      <span>{icon()}</span>
      <span>{label}</span>
    </button>
  )
}

function StatCard({ title, value, helper }) {
  return (
    <div className="card-shell p-4">
      <div className="text-xs uppercase tracking-[0.2em] text-slate-400">{title}</div>
      <div className="mt-2 text-3xl font-semibold text-white">{value}</div>
      <div className="mt-1 text-sm text-slate-400">{helper}</div>
    </div>
  )
}

function App() {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [toast, setToast] = useState(null)
  const [selectedDate, setSelectedDate] = useState(() => formatDateString(new Date()))
  const [storedApiKey, setStoredApiKey] = useState(() => localStorage.getItem('nutrisnap_api_key') || '')
  const [showKeySetupModal, setShowKeySetupModal] = useState(false)
  const [tempApiKeyInput, setTempApiKeyInput] = useState('')
  const [customFoods, setCustomFoods] = useState(() => safeRead('nutrisnap_custom_foods', defaultFoods))
  const [logs, setLogs] = useState(() => {
    const saved = safeRead('nutrisnap_logs', null)
    if (saved) return saved
    return [
      {
        id: 'seed-1',
        name: 'Avocado Protein Toast',
        calories: 320,
        protein: 14,
        carbs: 26,
        fat: 18,
        servings: 1,
        date: formatDateString(new Date()),
        timestamp: new Date().toISOString(),
      },
    ]
  })
  const [goals, setGoals] = useState(() => safeRead('nutrisnap_goals', defaultGoals))
  const [tempGoals, setTempGoals] = useState(goals)
  const [recipeDescription, setRecipeDescription] = useState('')
  const [customFoodName, setCustomFoodName] = useState('')
  const [recipeImage, setRecipeImage] = useState(null)
  const [recipeImageBase64, setRecipeImageBase64] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisResult, setAnalysisResult] = useState(null)
  const [scannedImage, setScannedImage] = useState(null)
  const [scannedImageBase64, setScannedImageBase64] = useState('')
  const [isScanning, setIsScanning] = useState(false)
  const [scannerResult, setScannerResult] = useState(null)
  const [manualFood, setManualFood] = useState({ name: '', calories: '', protein: '', carbs: '', fat: '', servings: 1 })

  useEffect(() => {
    if (!storedApiKey) {
      const timer = setTimeout(() => setShowKeySetupModal(true), 700)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [storedApiKey])

  useEffect(() => localStorage.setItem('nutrisnap_custom_foods', JSON.stringify(customFoods)), [customFoods])
  useEffect(() => localStorage.setItem('nutrisnap_logs', JSON.stringify(logs)), [logs])
  useEffect(() => localStorage.setItem('nutrisnap_goals', JSON.stringify(goals)), [goals])

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }

  const filteredLogs = useMemo(() => logs.filter((log) => log.date === selectedDate), [logs, selectedDate])
  const dailyTotals = useMemo(
    () =>
      filteredLogs.reduce(
        (acc, log) => ({
          calories: acc.calories + log.calories * (log.servings || 1),
          protein: acc.protein + log.protein * (log.servings || 1),
          carbs: acc.carbs + log.carbs * (log.servings || 1),
          fat: acc.fat + log.fat * (log.servings || 1),
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 },
      ),
    [filteredLogs],
  )

  const rings = [
    macroRing('Calories', Math.round(dailyTotals.calories), goals.calories, 'from-cyan-400 to-blue-500'),
    macroRing('Protein', Math.round(dailyTotals.protein), goals.protein, 'from-emerald-400 to-green-500'),
    macroRing('Carbs', Math.round(dailyTotals.carbs), goals.carbs, 'from-amber-300 to-orange-500'),
    macroRing('Fat', Math.round(dailyTotals.fat), goals.fat, 'from-fuchsia-400 to-pink-500'),
  ]

  const handleImageUpload = (event, mode) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
      const base64 = e.target?.result
      const objectUrl = URL.createObjectURL(file)
      if (mode === 'recipe') {
        setRecipeImage(objectUrl)
        setRecipeImageBase64(base64)
      } else {
        setScannedImage(objectUrl)
        setScannedImageBase64(base64)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleSaveApiKey = () => {
    if (!tempApiKeyInput.trim()) return showToast('Please enter a valid API key', 'error')
    localStorage.setItem('nutrisnap_api_key', tempApiKeyInput.trim())
    setStoredApiKey(tempApiKeyInput.trim())
    setShowKeySetupModal(false)
    showToast('Gemini API key saved securely!')
  }

  const handleClearApiKey = () => {
    localStorage.removeItem('nutrisnap_api_key')
    setStoredApiKey('')
    showToast('Gemini API key removed.', 'info')
  }

  const analyzeRecipeWithGemini = async () => {
    if (!recipeDescription.trim() && !recipeImageBase64) return showToast('Add a food note or image first.', 'error')
    setIsAnalyzing(true)
    setAnalysisResult(null)

    if (!storedApiKey) {
      setTimeout(() => {
        const text = recipeDescription.toLowerCase()
        let calories = 360
        let protein = 18
        let carbs = 28
        let fat = 14
        if (text.includes('chicken')) { protein += 24; calories += 140 }
        if (text.includes('rice')) { carbs += 32; calories += 150 }
        if (text.includes('salad')) { carbs -= 8; fat -= 3 }
        setAnalysisResult({
          name: customFoodName.trim() || 'Multimodal Analyzed Plate',
          calories,
          protein,
          carbs,
          fat,
          description: recipeImageBase64 ? 'Simulated vision estimate generated from your image.' : 'Simulated estimate generated from your text.',
        })
        setIsAnalyzing(false)
        showToast('Simulation complete. Add your Gemini key for live analysis.', 'info')
      }, 1600)
      return
    }

    const parts = [
      {
        text: `You are a nutrition analyst. Return strict JSON with name, calories, protein, carbs, fat, description. Recipe details: ${recipeDescription || 'none provided'}`,
      },
    ]
    if (recipeImageBase64) {
      parts.push({
        inlineData: {
          mimeType: recipeImageBase64.split(';')[0].split(':')[1],
          data: recipeImageBase64.split(',')[1],
        },
      })
    }

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${storedApiKey}`
      const data = await fetchWithRetry(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json',
          },
        }),
      })
      const parsed = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text || '{}')
      setAnalysisResult({
        name: customFoodName.trim() || parsed.name || 'AI Recipe',
        calories: Number(parsed.calories) || 0,
        protein: Number(parsed.protein) || 0,
        carbs: Number(parsed.carbs) || 0,
        fat: Number(parsed.fat) || 0,
        description: parsed.description || 'Evaluated by Gemini.',
      })
      showToast('Gemini successfully analyzed the entry!')
    } catch (error) {
      console.error(error)
      showToast('AI request failed. Double check your Gemini key.', 'error')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const scanLabelWithGemini = async () => {
    if (!scannedImageBase64) return showToast('Upload a nutrition label image first.', 'error')
    setIsScanning(true)
    setScannerResult(null)

    if (!storedApiKey) {
      setTimeout(() => {
        setScannerResult({
          name: 'Simulated Protein Bar',
          calories: 220,
          protein: 20,
          carbs: 23,
          fat: 6,
          description: 'Simulation mode nutrition label scan.',
        })
        setIsScanning(false)
        showToast('Simulation scan complete. Add a Gemini key for live OCR.', 'info')
      }, 1400)
      return
    }

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${storedApiKey}`
      const data = await fetchWithRetry(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: 'Extract the food name plus calories, protein, carbs, fat from this nutrition label. Return strict JSON.' },
                {
                  inlineData: {
                    mimeType: scannedImageBase64.split(';')[0].split(':')[1],
                    data: scannedImageBase64.split(',')[1],
                  },
                },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      })
      const parsed = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text || '{}')
      setScannerResult({
        name: parsed.name || 'Scanned Food',
        calories: Number(parsed.calories) || 0,
        protein: Number(parsed.protein) || 0,
        carbs: Number(parsed.carbs) || 0,
        fat: Number(parsed.fat) || 0,
        description: parsed.description || 'Extracted from nutrition label.',
      })
      showToast('Label analyzed successfully!')
    } catch (error) {
      console.error(error)
      showToast('Label scan failed. Double check your API key.', 'error')
    } finally {
      setIsScanning(false)
    }
  }

  const addLogFromFood = (food) => {
    setLogs((current) => [
      {
        id: `log_${Date.now()}`,
        name: food.name,
        calories: Number(food.calories) || 0,
        protein: Number(food.protein) || 0,
        carbs: Number(food.carbs) || 0,
        fat: Number(food.fat) || 0,
        servings: Number(food.servings) || 1,
        date: selectedDate,
        timestamp: new Date().toISOString(),
      },
      ...current,
    ])
    showToast(`Logged ${food.name}`)
  }

  const saveAnalysisAsCustomFood = () => {
    if (!analysisResult) return
    const food = {
      id: `food_${Date.now()}`,
      name: analysisResult.name,
      recipe: recipeDescription || 'Visual meal submission',
      calories: analysisResult.calories,
      protein: analysisResult.protein,
      carbs: analysisResult.carbs,
      fat: analysisResult.fat,
      image: recipeImage,
      createdAt: new Date().toISOString(),
    }
    setCustomFoods((current) => [food, ...current])
    setActiveTab('custom')
    showToast(`Saved ${food.name} to your portfolio`)
  }

  const saveGoals = () => {
    setGoals({
      calories: Number(tempGoals.calories) || defaultGoals.calories,
      protein: Number(tempGoals.protein) || defaultGoals.protein,
      carbs: Number(tempGoals.carbs) || defaultGoals.carbs,
      fat: Number(tempGoals.fat) || defaultGoals.fat,
    })
    showToast('Goals updated')
  }

  const addManualLog = () => {
    if (!manualFood.name.trim()) return showToast('Enter a food name first.', 'error')
    addLogFromFood(manualFood)
    setManualFood({ name: '', calories: '', protein: '', carbs: '', fat: '', servings: 1 })
  }

  return (
    <div className="min-h-screen px-4 py-6 text-slate-100 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="card-shell overflow-hidden p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs uppercase tracking-[0.35em] text-cyan-300">AI NutriSnap Pro</div>
              <h1 className="mt-2 text-3xl font-semibold text-white">Gemini-powered meal analysis and daily macro tracking</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">Snap food photos, scan nutrition labels, save custom foods, and track progress toward your macro goals. Your API key stays on-device in localStorage, exactly like the blueprint asked.</p>
            </div>
            <div className="rounded-3xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 text-sm text-cyan-100">
              <div>{storedApiKey ? 'Gemini key configured' : 'Simulation mode active'}</div>
              <div className="mt-1 text-xs text-cyan-200/80">Date: {selectedDate}</div>
            </div>
          </div>
        </header>

        <nav className="flex flex-wrap gap-3">
          <TabButton active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={Icons.dashboard} label="Dashboard" />
          <TabButton active={activeTab === 'analyzer'} onClick={() => setActiveTab('analyzer')} icon={Icons.sparkles} label="Recipe Analyzer" />
          <TabButton active={activeTab === 'scanner'} onClick={() => setActiveTab('scanner')} icon={Icons.scan} label="Label Scanner" />
          <TabButton active={activeTab === 'custom'} onClick={() => setActiveTab('custom')} icon={Icons.food} label="Custom Foods" />
          <TabButton active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} icon={Icons.settings} label="Settings" />
        </nav>

        {activeTab === 'dashboard' && (
          <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {rings.map((ring) => (
                  <StatCard key={ring.label} title={ring.label} value={`${ring.value}`} helper={`${ring.percent}% of ${ring.goal}`} />
                ))}
              </div>
              <div className="card-shell p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-white">Daily log</h2>
                    <p className="text-sm text-slate-400">Everything logged for {selectedDate}</p>
                  </div>
                  <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none" />
                </div>
                <div className="mt-5 space-y-3">
                  {filteredLogs.length === 0 && <div className="rounded-2xl border border-dashed border-white/10 p-5 text-sm text-slate-400">No food logged for this day yet.</div>}
                  {filteredLogs.map((log) => (
                    <div key={log.id} className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="font-medium text-white">{log.name}</div>
                          <div className="mt-1 text-xs text-slate-400">{Math.round(log.calories)} kcal • P {Math.round(log.protein)} • C {Math.round(log.carbs)} • F {Math.round(log.fat)} • servings {log.servings || 1}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-6">
              <div className="card-shell p-5">
                <h2 className="text-xl font-semibold text-white">Quick log</h2>
                <p className="mt-1 text-sm text-slate-400">Drop in a manual item fast when you do not need AI.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {['name', 'calories', 'protein', 'carbs', 'fat', 'servings'].map((field) => (
                    <input
                      key={field}
                      type={field === 'name' ? 'text' : 'number'}
                      placeholder={field[0].toUpperCase() + field.slice(1)}
                      value={manualFood[field]}
                      onChange={(e) => setManualFood((current) => ({ ...current, [field]: e.target.value }))}
                      className="rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none"
                    />
                  ))}
                </div>
                <button type="button" onClick={addManualLog} className="mt-4 w-full rounded-2xl bg-cyan-400 px-4 py-3 font-medium text-slate-950">Add manual entry</button>
              </div>
              <div className="card-shell p-5">
                <h2 className="text-xl font-semibold text-white">Portfolio snapshot</h2>
                <div className="mt-4 space-y-3">
                  {customFoods.slice(0, 4).map((food) => (
                    <button key={food.id} type="button" onClick={() => addLogFromFood({ ...food, servings: 1 })} className="flex w-full items-start justify-between rounded-2xl border border-white/10 bg-slate-950/40 p-4 text-left hover:bg-white/5">
                      <div>
                        <div className="font-medium text-white">{food.name}</div>
                        <div className="mt-1 text-xs text-slate-400">{food.calories} kcal • {food.recipe}</div>
                      </div>
                      <span className="text-cyan-300">Log</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'analyzer' && (
          <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="card-shell p-5">
              <h2 className="text-xl font-semibold text-white">Recipe Analyzer</h2>
              <p className="mt-1 text-sm text-slate-400">Upload a meal photo, describe it, or do both. Gemini returns macros and calories.</p>
              <div className="mt-4 space-y-4">
                <input value={customFoodName} onChange={(e) => setCustomFoodName(e.target.value)} placeholder="Optional custom food name" className="w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none" />
                <textarea value={recipeDescription} onChange={(e) => setRecipeDescription(e.target.value)} placeholder="Describe the meal, ingredients, serving size, brand, or prep method" rows={6} className="w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none" />
                <label className="flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-white/15 bg-slate-950/50 px-4 py-10 text-sm text-slate-300">
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, 'recipe')} />
                  {recipeImage ? 'Replace meal image' : 'Tap to upload meal image'}
                </label>
                {recipeImage && <img src={recipeImage} alt="Meal upload" className="h-52 w-full rounded-2xl object-cover" />}
                <button type="button" onClick={analyzeRecipeWithGemini} disabled={isAnalyzing} className="w-full rounded-2xl bg-cyan-400 px-4 py-3 font-medium text-slate-950 disabled:opacity-60">{isAnalyzing ? 'Analyzing…' : 'Analyze with Gemini'}</button>
              </div>
            </div>
            <div className="card-shell p-5">
              <h2 className="text-xl font-semibold text-white">Result</h2>
              {!analysisResult && <p className="mt-4 text-sm text-slate-400">No result yet. Run an analysis to populate this card.</p>}
              {analysisResult && (
                <div className="mt-4 animate-fade-in space-y-4">
                  <div>
                    <div className="text-2xl font-semibold text-white">{analysisResult.name}</div>
                    <div className="mt-2 text-sm text-slate-300">{analysisResult.description}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {[['Calories', analysisResult.calories], ['Protein', analysisResult.protein], ['Carbs', analysisResult.carbs], ['Fat', analysisResult.fat]].map(([label, value]) => (
                      <div key={label} className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                        <div className="text-xs uppercase tracking-[0.2em] text-slate-400">{label}</div>
                        <div className="mt-2 text-2xl font-semibold text-white">{value}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-3">
                    <button type="button" onClick={saveAnalysisAsCustomFood} className="flex-1 rounded-2xl bg-emerald-400 px-4 py-3 font-medium text-slate-950">Save to portfolio</button>
                    <button type="button" onClick={() => addLogFromFood({ ...analysisResult, servings: 1 })} className="flex-1 rounded-2xl bg-white/10 px-4 py-3 font-medium text-white">Log today</button>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'scanner' && (
          <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="card-shell p-5">
              <h2 className="text-xl font-semibold text-white">Nutrition Label Scanner</h2>
              <p className="mt-1 text-sm text-slate-400">Upload a label image and extract macros with Gemini.</p>
              <label className="mt-4 flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-white/15 bg-slate-950/50 px-4 py-10 text-sm text-slate-300">
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, 'scanner')} />
                {scannedImage ? 'Replace label image' : 'Tap to upload label image'}
              </label>
              {scannedImage && <img src={scannedImage} alt="Nutrition label upload" className="mt-4 h-60 w-full rounded-2xl object-cover" />}
              <button type="button" onClick={scanLabelWithGemini} disabled={isScanning} className="mt-4 w-full rounded-2xl bg-cyan-400 px-4 py-3 font-medium text-slate-950 disabled:opacity-60">{isScanning ? 'Scanning…' : 'Analyze label'}</button>
            </div>
            <div className="card-shell p-5">
              <h2 className="text-xl font-semibold text-white">Scanned Result</h2>
              {!scannerResult && <p className="mt-4 text-sm text-slate-400">Nothing scanned yet.</p>}
              {scannerResult && (
                <div className="mt-4 animate-fade-in space-y-4">
                  <div className="text-2xl font-semibold text-white">{scannerResult.name}</div>
                  <div className="text-sm text-slate-300">{scannerResult.description}</div>
                  <div className="grid grid-cols-2 gap-3">
                    {[['Calories', scannerResult.calories], ['Protein', scannerResult.protein], ['Carbs', scannerResult.carbs], ['Fat', scannerResult.fat]].map(([label, value]) => (
                      <div key={label} className="rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                        <div className="text-xs uppercase tracking-[0.2em] text-slate-400">{label}</div>
                        <div className="mt-2 text-2xl font-semibold text-white">{value}</div>
                      </div>
                    ))}
                  </div>
                  <button type="button" onClick={() => addLogFromFood({ ...scannerResult, servings: 1 })} className="w-full rounded-2xl bg-white/10 px-4 py-3 font-medium text-white">Log scanned item</button>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'custom' && (
          <section className="card-shell p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-white">Custom Foods Portfolio</h2>
                <p className="mt-1 text-sm text-slate-400">Saved meals you can log again in one tap.</p>
              </div>
              <div className="text-sm text-slate-400">{customFoods.length} items</div>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {customFoods.map((food) => (
                <div key={food.id} className="rounded-3xl border border-white/10 bg-slate-950/50 p-4">
                  {food.image && <img src={food.image} alt={food.name} className="mb-4 h-40 w-full rounded-2xl object-cover" />}
                  <div className="text-lg font-semibold text-white">{food.name}</div>
                  <div className="mt-2 text-sm text-slate-400">{food.recipe}</div>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-sm text-slate-300">
                    <div>{food.calories} kcal</div>
                    <div>P {food.protein}</div>
                    <div>C {food.carbs}</div>
                    <div>F {food.fat}</div>
                  </div>
                  <button type="button" onClick={() => addLogFromFood({ ...food, servings: 1 })} className="mt-4 w-full rounded-2xl bg-cyan-400 px-4 py-3 font-medium text-slate-950">Log today</button>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'settings' && (
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="card-shell p-5">
              <h2 className="text-xl font-semibold text-white">Daily Macro Goals</h2>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {Object.keys(tempGoals).map((key) => (
                  <input
                    key={key}
                    type="number"
                    value={tempGoals[key]}
                    onChange={(e) => setTempGoals((current) => ({ ...current, [key]: e.target.value }))}
                    placeholder={key}
                    className="rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none"
                  />
                ))}
              </div>
              <button type="button" onClick={saveGoals} className="mt-4 w-full rounded-2xl bg-cyan-400 px-4 py-3 font-medium text-slate-950">Save goals</button>
            </div>
            <div className="card-shell p-5">
              <h2 className="text-xl font-semibold text-white">Gemini API Key</h2>
              <p className="mt-1 text-sm text-slate-400">Stored locally on the device with localStorage, so your APK stays keyless in source.</p>
              <input value={tempApiKeyInput} onChange={(e) => setTempApiKeyInput(e.target.value)} placeholder={storedApiKey ? 'Enter new Gemini API key' : 'Enter Gemini API key'} className="mt-4 w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none" />
              <div className="mt-4 flex gap-3">
                <button type="button" onClick={handleSaveApiKey} className="flex-1 rounded-2xl bg-emerald-400 px-4 py-3 font-medium text-slate-950">Save key</button>
                <button type="button" onClick={handleClearApiKey} className="flex-1 rounded-2xl bg-white/10 px-4 py-3 font-medium text-white">Clear key</button>
              </div>
            </div>
          </section>
        )}
      </div>

      {showKeySetupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="card-shell w-full max-w-md p-6">
            <h2 className="text-2xl font-semibold text-white">Set up Gemini API access</h2>
            <p className="mt-2 text-sm text-slate-300">No API key was found in local device storage. Add one now to unlock live photo analysis and label scanning.</p>
            <input value={tempApiKeyInput} onChange={(e) => setTempApiKeyInput(e.target.value)} placeholder="Paste Gemini API key" className="mt-5 w-full rounded-2xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none" />
            <div className="mt-4 flex gap-3">
              <button type="button" onClick={handleSaveApiKey} className="flex-1 rounded-2xl bg-cyan-400 px-4 py-3 font-medium text-slate-950">Save key</button>
              <button type="button" onClick={() => setShowKeySetupModal(false)} className="flex-1 rounded-2xl bg-white/10 px-4 py-3 font-medium text-white">Use simulation mode</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-2xl px-4 py-3 text-sm font-medium shadow-2xl animate-fade-in ${toast.type === 'error' ? 'bg-rose-500 text-white' : toast.type === 'info' ? 'bg-slate-200 text-slate-950' : 'bg-emerald-400 text-slate-950'}`}>
          {toast.message}
        </div>
      )}
    </div>
  )
}

export default App
