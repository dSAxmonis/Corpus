import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import SpacePicker from '../spaces/SpacePicker.jsx'

const TYPES = [
  { value: 'link', label: 'LINK', color: '#1d52d8', tex: 'tex-blue' },
  { value: 'note', label: 'NOTE', color: '#ea5834', tex: 'tex-red' },
  { value: 'quote', label: 'QUOTE', color: '#258b30', tex: 'tex-green' },
  { value: 'image', label: 'IMAGE', color: '#faa200', tex: 'tex-orange' },
  { value: 'pdf', label: 'PDF', color: '#9439f9', tex: 'tex-purple' },
]

const MAX_PDF_BYTES = 50 * 1024 * 1024
const isPdfFile = f => f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name))
const formatSize = b => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

export default function SaveComposer({ isOpen, onClose, onSave, isSaving, initialFile }) {
  const [type, setType] = useState('link')
  const [url, setUrl] = useState('')
  const [content, setContent] = useState('')
  const [title, setTitle] = useState('')
  const [spaceId, setSpaceId] = useState(null)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [error, setError] = useState('')
  const [pdfFile, setPdfFile] = useState(null)
  const [aiOptOut, setAiOptOut] = useState(false)
  const [pdfDragOver, setPdfDragOver] = useState(false)
  const fileRef = useRef(null)
  const pdfRef = useRef(null)

  // A file dropped anywhere on the dashboard opens the composer pre-filled
  useEffect(() => {
    if (!isOpen || !initialFile) return
    if (isPdfFile(initialFile)) { setType('pdf'); choosePdf(initialFile) }
    else if (initialFile.type?.startsWith('image/')) {
      setType('image'); setImageFile(initialFile); setImagePreview(URL.createObjectURL(initialFile))
    } else setError("That file type isn't supported yet — try a PDF or an image.")
  }, [isOpen, initialFile])

  function choosePdf(file) {
    setError('')
    if (!isPdfFile(file)) return setError("That file isn't a PDF.")
    if (file.size > MAX_PDF_BYTES) return setError('PDFs can be up to 50 MB.')
    setPdfFile(file)
  }

  function reset() {
    setType('link'); setUrl(''); setContent(''); setTitle(''); setSpaceId(null)
    setImageFile(null); setImagePreview(null); setError('')
    setPdfFile(null); setAiOptOut(false); setPdfDragOver(false)
  }
  function handleClose() { reset(); onClose() }

  // The header says "esc", so make the key actually close the composer
  useEffect(() => {
    if (!isOpen) return
    const onKey = e => { if (e.key === 'Escape') handleClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function handleFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  function handleSubmit(e) {
    if (e) e.preventDefault()
    setError('')
    if (type === 'link' && !url.trim()) return setError('Paste a URL.')
    if ((type === 'note' || type === 'quote') && !content.trim()) return setError('Write something.')
    if (type === 'image' && !imageFile) return setError('Choose an image.')
    if (type === 'pdf' && !pdfFile) return setError('Choose a PDF.')

    // Close the composer immediately so the user can see the animated saving card in the grid
    onSave({ type, url, content, title, imageFile, pdfFile, aiOptOut, spaceId })
    handleClose()
  }

  const active = TYPES.find(t => t.value === type) || TYPES[0]

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          onClick={handleClose}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/10 backdrop-blur-sm"></div>

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.3 }}
            onClick={e => e.stopPropagation()}
            className="relative tex-cardboard w-full max-w-[640px] max-h-[calc(100vh-2rem)] overflow-y-auto rounded-[24px] flex flex-col soft-shadow-lg transition-all"
          >
            {/* Textured header strip in the selected type's colour */}
            <div className={`${active.tex} flex justify-between items-center px-6 py-3.5 transition-colors`}>
              <span className={`text-[12px] font-hanken font-black uppercase tracking-[0.2em] ${type === 'image' ? 'text-black' : 'text-white'}`}>
                New Entry
              </span>
              <button
                type="button"
                className={`text-[11px] font-hanken font-black uppercase tracking-wider px-2.5 py-1 rounded-full border transition-colors ${type === 'image' ? 'text-black/70 border-black/20 hover:bg-black/10' : 'text-white/90 border-white/40 hover:bg-white/15'}`}
                onClick={handleClose}
                aria-label="Close (Esc)"
              >
                esc
              </button>
            </div>

            <div className="p-6 sm:p-8 flex flex-col gap-6">
              <div className="flex justify-between items-center flex-wrap gap-3">
                <div className="flex gap-2 flex-wrap">
                  {TYPES.map(t => {
                    const isSelected = type === t.value
                    return (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setType(t.value)}
                        className={`px-4 sm:px-5 py-2 rounded-full text-[12px] font-black font-hanken tracking-wide transition-all select-none ${
                          isSelected
                            ? `${t.tex} ${t.value === 'image' ? 'text-black' : 'text-white'} soft-shadow-sm`
                            : 'hover:-translate-y-0.5'
                        }`}
                        style={isSelected ? undefined : { color: t.color, backgroundColor: `${t.color}1a` }}
                        aria-pressed={isSelected}
                      >
                        {t.label}
                      </button>
                    )
                  })}
                </div>

                <SpacePicker value={spaceId} onChange={setSpaceId} />
              </div>

              <div className="min-h-[220px]">
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  {type === 'link' && (
                    <div className="view-content flex flex-col gap-4">
                      <input
                        type="url"
                        autoFocus
                        value={url}
                        onChange={e => setUrl(e.target.value)}
                        placeholder="https://"
                        className="w-full border border-black/[0.08] rounded-[12px] bg-[#fdfbf7]/85 shadow-[inset_0_1px_3px_rgba(60,40,10,0.10)] p-4 text-[18px] font-roc focus:ring-0 focus:outline-none transition-all placeholder:text-gray-300 input-focus-link text-black"
                      />
                      <input
                        type="text"
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        placeholder="Title (optional)"
                        className="w-full border border-black/[0.08] rounded-[12px] bg-[#fdfbf7]/85 shadow-[inset_0_1px_3px_rgba(60,40,10,0.10)] p-4 text-[14px] font-circular focus:ring-0 focus:outline-none transition-all placeholder:text-gray-300 input-focus-link text-black"
                      />
                    </div>
                  )}

                  {type === 'note' && (
                    <div className="view-content flex flex-col gap-4">
                      <input
                        type="text"
                        autoFocus
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        placeholder="Title (optional)"
                        className="w-full border border-black/[0.08] rounded-[12px] bg-[#fdfbf7]/85 shadow-[inset_0_1px_3px_rgba(60,40,10,0.10)] p-4 text-[18px] font-roc focus:ring-0 focus:outline-none transition-all placeholder:text-gray-300 input-focus-note text-black"
                      />
                      <textarea
                        value={content}
                        onChange={e => setContent(e.target.value)}
                        placeholder="Start writing..."
                        className="w-full border border-black/[0.08] rounded-[12px] bg-[#fdfbf7]/85 shadow-[inset_0_1px_3px_rgba(60,40,10,0.10)] p-4 text-[14px] font-circular focus:ring-0 focus:outline-none transition-all placeholder:text-gray-300 input-focus-note min-h-[120px] text-black"
                      ></textarea>
                    </div>
                  )}

                  {type === 'quote' && (
                    <div className="view-content flex flex-col gap-4">
                      <textarea
                        autoFocus
                        value={content}
                        onChange={e => setContent(e.target.value)}
                        placeholder='"The quote goes here"'
                        className="w-full border border-black/[0.08] rounded-[12px] bg-[#fdfbf7]/85 shadow-[inset_0_1px_3px_rgba(60,40,10,0.10)] p-4 text-[18px] italic font-roc focus:ring-0 focus:outline-none transition-all placeholder:text-gray-300 input-focus-quote min-h-[100px] text-black"
                      ></textarea>
                      <input
                        type="text"
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        placeholder="Author (optional)"
                        className="w-full border border-black/[0.08] rounded-[12px] bg-[#fdfbf7]/85 shadow-[inset_0_1px_3px_rgba(60,40,10,0.10)] p-4 text-[14px] font-circular focus:ring-0 focus:outline-none transition-all placeholder:text-gray-300 input-focus-quote text-black"
                      />
                    </div>
                  )}

                  {type === 'image' && (
                    <div className="view-content flex flex-col gap-4">
                      {imagePreview ? (
                        <div className="relative rounded-[8px] overflow-hidden border-2 border-gray-100">
                          <img src={imagePreview} alt="preview" className="w-full h-48 object-cover"/>
                          <button
                            type="button"
                            onClick={() => { setImageFile(null); setImagePreview(null) }}
                            className="absolute top-2 right-2 tex-paper soft-shadow-sm font-mono text-[10px] px-2 py-1 rounded-[8px]"
                          >
                            change
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => fileRef.current?.click()}
                          className="w-full border-2 border-dashed border-black/15 rounded-[14px] flex flex-col items-center justify-center gap-2 hover:border-[#faa200] transition-colors cursor-pointer bg-[#fdfbf7]/60 min-h-[140px] select-none py-6"
                        >
                          <svg className="w-8 h-8 text-gray-300 group-hover:text-[#faa200] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path d="M12 4v16m8-8H4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"></path>
                          </svg>
                          <span className="text-[13px] font-bold font-circular text-gray-400 group-hover:text-[#faa200] transition-colors">
                            Drop an image here or click to upload
                          </span>
                        </div>
                      )}
                      <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden"/>
                      
                      <input
                        type="text"
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        placeholder="Title (optional)"
                        className="w-full border border-black/[0.08] rounded-[12px] bg-[#fdfbf7]/85 shadow-[inset_0_1px_3px_rgba(60,40,10,0.10)] p-4 text-[14px] font-circular focus:ring-0 focus:outline-none transition-all placeholder:text-gray-300 input-focus-image text-black"
                      />
                    </div>
                  )}

                  {type === 'pdf' && (
                    <div className="view-content flex flex-col gap-4">
                      {pdfFile ? (
                        <div className="flex items-center gap-4 border border-black/[0.08] rounded-[14px] bg-[#fdfbf7]/85 p-4">
                          <div className="w-11 h-14 shrink-0 rounded-[6px] tex-purple text-white flex items-end justify-center pb-1.5 text-[9px] font-bold font-circular tracking-wider soft-shadow-sm">
                            PDF
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-bold font-circular text-black truncate">{pdfFile.name}</p>
                            <p className="text-[12px] font-circular text-gray-400">{formatSize(pdfFile.size)} · encrypted before it's stored</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPdfFile(null)}
                            className="tex-paper soft-shadow-sm font-mono text-[10px] px-2 py-1 rounded-[8px]"
                          >
                            change
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => pdfRef.current?.click()}
                          onDragOver={e => { e.preventDefault(); setPdfDragOver(true) }}
                          onDragLeave={() => setPdfDragOver(false)}
                          onDrop={e => { e.preventDefault(); e.stopPropagation(); setPdfDragOver(false); choosePdf(e.dataTransfer.files?.[0]) }}
                          className={`w-full border-2 border-dashed rounded-[14px] flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer min-h-[140px] select-none py-6 ${pdfDragOver ? 'border-[#9439f9] bg-[#9439f9]/5' : 'border-black/15 bg-[#fdfbf7]/60 hover:border-[#9439f9]'}`}
                        >
                          <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z M14 3v5h5 M12 17v-6 M9 14l3-3 3 3" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
                          </svg>
                          <span className="text-[13px] font-bold font-circular text-gray-400">Drop a PDF here or click to choose</span>
                          <span className="text-[11px] font-circular text-gray-300">Every page becomes searchable · up to 50 MB</span>
                        </div>
                      )}
                      <input ref={pdfRef} type="file" accept="application/pdf,.pdf" onChange={e => choosePdf(e.target.files?.[0])} className="hidden" />

                      <input
                        type="text"
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        placeholder="Title (optional — we'll use the filename)"
                        className="w-full border border-black/[0.08] rounded-[12px] bg-[#fdfbf7]/85 shadow-[inset_0_1px_3px_rgba(60,40,10,0.10)] p-4 text-[14px] font-circular focus:ring-0 focus:outline-none transition-all placeholder:text-gray-300 text-black focus:border-[#9439f9]"
                      />
                    </div>
                  )}

                  {/* Decide BEFORE saving: once sent to an AI provider, it can't be un-sent */}
                  <div className="flex items-center justify-between gap-4 select-none rounded-[14px] bg-[#fdfbf7]/80 shadow-[inset_0_1px_3px_rgba(60,40,10,0.12)] px-4 py-3">
                    <span className="flex flex-col">
                      <span className="text-[13px] font-hanken font-black text-black">Keep away from AI</span>
                      <span className="text-[11.5px] font-circular text-black/45">
                        {aiOptOut ? 'Never sent to an AI provider' : 'AI writes a summary and tags'}
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={aiOptOut}
                      aria-label="Keep away from AI"
                      title={aiOptOut ? 'Never sent to an AI provider: no summary, tags or search by meaning' : 'AI makes a summary, tags and search by meaning'}
                      onClick={() => setAiOptOut(v => !v)}
                      className={`shrink-0 w-11 h-[24px] rounded-full relative transition-colors shadow-[inset_0_1px_3px_rgba(0,0,0,0.25)] ${aiOptOut ? 'tex-green' : 'bg-black/15'}`}
                    >
                      <span className={`absolute top-[4px] w-4 h-4 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.3)] transition-all ${aiOptOut ? 'left-[24px]' : 'left-[4px]'}`} />
                    </button>
                  </div>

                  {error && <p className="text-[12.5px] text-red-600 font-circular">{error}</p>}
                </form>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex justify-end items-center gap-3 px-6 sm:px-8 pb-7">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-3.5 text-[13px] font-black font-hanken text-black/50 hover:text-black transition-colors uppercase tracking-wider select-none"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSaving}
                className={`${active.tex} ${type === 'image' ? 'text-black' : 'text-white'} px-10 py-3.5 rounded-[12px] text-[14px] font-black font-hanken uppercase tracking-widest soft-shadow hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-50 select-none`}
              >
                {isSaving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
