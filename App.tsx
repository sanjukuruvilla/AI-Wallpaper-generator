import React, { useState } from 'react';
import { Sparkles, Wand2, RefreshCw, Loader2, ImagePlus, AlertCircle, Download, Monitor, Smartphone, Maximize2, Minimize2, Square, Film, Image as ImageIcon, Video, Key, Ban } from 'lucide-react';
import { generateOrEditImage, generateVideo } from './services/geminiService';
import { ImageUploader } from './components/ImageUploader';
import { GeneratedMedia, GeneratedImage, GeneratedVideo, MediaType } from './types';
import { processAndDownload, RESOLUTION_PRESETS, ExportPreset } from './utils/imageProcessor';

const EXAMPLE_PROMPT = "Hyperrealistic photograph, full portrait of a beautiful young woman, complete head and face visible, frame from above head to mid-chest. She stands on a sunny beach at golden hour, smirking confidently with fine sand particles on her skin and face. She wears a stylish bikini. An intricate, detailed tattoo spans from her shoulder down to her chest between the bikini top. Shot with an 85mm portrait lens, f/2.8 aperture, shallow depth of field, sharp focus on eyes and tattoo, photorealistic, 8k resolution, detailed skin texture.";

const EXAMPLE_NEGATIVE_PROMPT = "cropped head, cropped forehead, cut off head, cut off chin, zoomed in, extreme closeup, torso shot, floating head, no body, badly framed, off-center, disfigured, deformed, distorted, poorly drawn, bad anatomy, wrong anatomy, extra limb, missing limb, floating limbs, mutated hands and fingers, disconnected limbs, mutation, ugly, disgusting, blurry, out of focus, amputation, wrinkles, old, text, watermark, signature, chubby, plastic, unreal, cartoon";

const App: React.FC = () => {
  const [mode, setMode] = useState<MediaType>('image');
  const [prompt, setPrompt] = useState<string>('');
  const [negativePrompt, setNegativePrompt] = useState<string>('');
  const [inputImage, setInputImage] = useState<string | null>(null);
  const [inputImageMimeType, setInputImageMimeType] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<string>('16:9');
  const [batchSize, setBatchSize] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [results, setResults] = useState<GeneratedMedia[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [videoKeyRequired, setVideoKeyRequired] = useState<boolean>(false);
  
  const [downloadingPreset, setDownloadingPreset] = useState<string | null>(null);

  const handleImageSelected = (base64: string, mimeType: string) => {
    setInputImage(base64);
    setInputImageMimeType(mimeType);
    setResults([]); 
  };

  const handleImageRemoved = () => {
    setInputImage(null);
    setInputImageMimeType(null);
  };

  const checkVideoApiKey = async (): Promise<boolean> => {
    const aiStudio = (window as any).aistudio;
    if (!aiStudio) return true; // Fallback for dev
    const hasKey = await aiStudio.hasSelectedApiKey();
    if (!hasKey) {
      setVideoKeyRequired(true);
      return false;
    }
    setVideoKeyRequired(false);
    return true;
  };

  const openKeySelection = async () => {
    const aiStudio = (window as any).aistudio;
    if (aiStudio) {
      await aiStudio.openSelectKey();
      // Re-check after selection
      const hasKey = await aiStudio.hasSelectedApiKey();
      if (hasKey) setVideoKeyRequired(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim() && !inputImage) return;

    setIsLoading(true);
    setError(null);
    setResults([]);

    try {
      if (mode === 'video') {
        const hasKey = await checkVideoApiKey();
        if (!hasKey) {
          setIsLoading(false);
          return;
        }

        const videoUrl = await generateVideo(
          prompt, 
          negativePrompt || undefined,
          aspectRatio, 
          inputImage || undefined, 
          inputImageMimeType || undefined
        );

        const newVideo: GeneratedVideo = {
          id: Date.now().toString(),
          type: 'video',
          url: videoUrl,
          prompt: prompt,
          timestamp: Date.now(),
          mimeType: 'video/mp4'
        };
        setResults([newVideo]);

      } else {
        // Image Mode - Handle Batch
        
        // Dynamic prompt adjustment for 16:9 to prevent vertical cropping of portraits
        let framingAdjustment = "";
        if (aspectRatio === '16:9') {
            framingAdjustment = ", wide angle shot, cinematic horizontal composition, zoomed out to fit head and body, ensure subject is fully visible within frame, no cropping";
        } else if (aspectRatio === '9:16') {
            framingAdjustment = ", vertical composition, full height portrait, ensure head and body are fully visible, no cropping of forehead or chin";
        } else if (aspectRatio === '1:1') {
            framingAdjustment = ", centered composition, balanced framing, ensure subject is fully visible within square frame";
        }

        const enhancedPrompt = `${prompt}${framingAdjustment}, 16k resolution, ultra realistic, ultra quality, highly detailed masterpiece, 8k, photorealistic`;
        
        // Create an array of promises based on batch size
        const promises = Array.from({ length: batchSize }).map(() => 
          generateOrEditImage(
            enhancedPrompt,
            negativePrompt || undefined,
            inputImage || undefined,
            inputImageMimeType || undefined,
            aspectRatio
          )
        );

        const responses = await Promise.all(promises);
        
        const newImages: GeneratedImage[] = [];
        responses.forEach((res, index) => {
          if (res.imageUrl) {
            newImages.push({
              id: `${Date.now()}-${index}`,
              type: 'image',
              url: res.imageUrl,
              prompt: prompt,
              isEdit: !!inputImage,
              timestamp: Date.now(),
            });
          }
        });

        if (newImages.length === 0) {
           throw new Error("No images were generated.");
        }
        setResults(newImages);
      }

    } catch (err: any) {
      console.error(err);
      if (err.message && (err.message.includes("429") || err.message.includes("RESOURCE_EXHAUSTED"))) {
          setError("Usage Limit Exceeded. Please try again later or check your API quota.");
      } else if (err.message && err.message.includes("Requested entity was not found")) {
         setError("API Key Error. Please re-select your API key.");
         setVideoKeyRequired(true);
      } else {
         setError(err.message || "An unexpected error occurred.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const fillExamplePrompt = () => {
    setPrompt(EXAMPLE_PROMPT);
    setNegativePrompt(EXAMPLE_NEGATIVE_PROMPT);
    handleImageRemoved();
  };

  const handleDownload = async (media: GeneratedMedia, preset?: ExportPreset) => {
    if (media.type === 'video') {
        // Direct download for video
        const link = document.createElement('a');
        link.href = media.url;
        link.download = `veo-generation-${media.id}.mp4`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return;
    }

    if (!preset) return; // Should not happen for image
    
    setDownloadingPreset(preset.name);
    try {
      const filename = `wallpaper-${preset.name.replace(/[\s/]+/g, '-').toLowerCase()}-${media.id}.png`;
      await processAndDownload(media.url, filename, preset);
    } catch (err) {
      console.error("Export failed:", err);
      alert("Failed to export image. Please try again.");
    } finally {
      setDownloadingPreset(null);
    }
  };

  const getResolutionIcon = (name: string) => {
    if (name.includes('8K')) return <Maximize2 size={16} />;
    if (name.includes('144p')) return <Minimize2 size={16} />;
    return <Monitor size={16} />;
  };

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 font-sans selection:bg-accent-DEFAULT selection:text-black">
      
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-[#050505]/90 backdrop-blur-md border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-zinc-700 to-zinc-900 border border-zinc-600 flex items-center justify-center shadow-lg shadow-black/50">
               <Wand2 className="text-accent-DEFAULT" size={18} />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white tracking-wide uppercase">
                High Performance
              </h1>
              <p className="text-[10px] text-zinc-500 font-mono tracking-tighter">
                GENERATION SUITE
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-zinc-500 border border-zinc-800 rounded-full px-3 py-1 bg-zinc-900/50">
             <span className="w-2 h-2 rounded-full bg-accent-DEFAULT animate-pulse"></span>
             {mode === 'image' ? 'Gemini 2.5 Flash Image' : 'Veo 3.1 Fast Preview'}
          </div>
        </div>
      </header>

      <main className="pt-24 pb-12 max-w-7xl mx-auto px-4 sm:px-6">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* LEFT COLUMN: Controls (4/12 columns) */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Mode Switcher */}
            <div className="bg-zinc-900/40 p-1 rounded-xl flex gap-1 border border-zinc-800">
                <button
                    onClick={() => { setMode('image'); setResults([]); }}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 transition-all duration-300 ${
                        mode === 'image' 
                          ? 'bg-zinc-800 text-white shadow-[0_0_10px_rgba(255,255,255,0.1)]' 
                          : 'text-zinc-500 hover:text-white hover:bg-zinc-800/50'
                    }`}
                >
                    <ImageIcon size={14} /> Wallpaper
                </button>
                <button
                    onClick={() => { setMode('video'); setResults([]); }}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 transition-all duration-300 ${
                        mode === 'video' 
                          ? 'bg-zinc-800 text-white shadow-[0_0_10px_rgba(255,255,255,0.1)]' 
                          : 'text-zinc-500 hover:text-white hover:bg-zinc-800/50'
                    }`}
                >
                    <Film size={14} /> Animation
                </button>
            </div>

            {/* Input Form */}
            <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-5 shadow-inner">
              
              <ImageUploader 
                onImageSelected={handleImageSelected} 
                onImageRemoved={handleImageRemoved}
                selectedImage={inputImage}
              />

              <form onSubmit={handleSubmit} className="space-y-6">
                
                {/* Format / Aspect Ratio Selection */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider block">
                    Select Format
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setAspectRatio('16:9')}
                      className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all duration-300 ${
                        aspectRatio === '16:9' 
                          ? 'bg-zinc-900 border-accent-DEFAULT text-white shadow-[0_0_15px_-3px_rgba(245,158,11,0.4)]' 
                          : 'bg-black/50 text-zinc-400 border-zinc-700 hover:bg-zinc-800 hover:text-white hover:border-zinc-500 hover:shadow-[0_0_10px_rgba(255,255,255,0.1)]'
                      }`}
                    >
                      <Monitor size={20} />
                      <span className="text-[10px] font-bold">16:9</span>
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => setAspectRatio('9:16')}
                      className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all duration-300 ${
                        aspectRatio === '9:16' 
                          ? 'bg-zinc-900 border-accent-DEFAULT text-white shadow-[0_0_15px_-3px_rgba(245,158,11,0.4)]' 
                          : 'bg-black/50 text-zinc-400 border-zinc-700 hover:bg-zinc-800 hover:text-white hover:border-zinc-500 hover:shadow-[0_0_10px_rgba(255,255,255,0.1)]'
                      }`}
                    >
                      <Smartphone size={20} />
                      <span className="text-[10px] font-bold">9:16</span>
                    </button>

                    <button
                      type="button"
                      disabled={mode === 'video'}
                      onClick={() => setAspectRatio('1:1')}
                      className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all duration-300 ${
                        aspectRatio === '1:1' 
                          ? 'bg-zinc-900 border-accent-DEFAULT text-white shadow-[0_0_15px_-3px_rgba(245,158,11,0.4)]' 
                          : 'bg-black/50 text-zinc-400 border-zinc-700 hover:bg-zinc-800 hover:text-white hover:border-zinc-500 hover:shadow-[0_0_10px_rgba(255,255,255,0.1)]'
                      } ${mode === 'video' ? 'opacity-30 cursor-not-allowed' : ''}`}
                    >
                      <Square size={20} />
                      <span className="text-[10px] font-bold">1:1</span>
                    </button>
                  </div>
                </div>

                {/* Batch Size (Image Mode Only) */}
                {mode === 'image' && (
                  <div className="space-y-2">
                     <label className="text-xs font-semibold text-zinc-300 uppercase tracking-wider flex justify-between">
                       <span>Batch Size</span>
                       <span className="text-accent-DEFAULT">{batchSize}</span>
                     </label>
                     <input 
                        type="range" 
                        min="1" 
                        max="4" 
                        step="1" 
                        value={batchSize}
                        onChange={(e) => setBatchSize(parseInt(e.target.value))}
                        className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-accent-DEFAULT"
                     />
                     <div className="flex justify-between text-[10px] text-zinc-500">
                        <span>1</span>
                        <span>4</span>
                     </div>
                  </div>
                )}

                {/* Prompt Input */}
                <div className="space-y-2">
                  <div className="flex justify-between items-end">
                    <label htmlFor="prompt" className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                      Prompt
                    </label>
                    {!inputImage && mode === 'image' && (
                       <button
                         type="button"
                         onClick={fillExamplePrompt}
                         className="text-[10px] text-accent-DEFAULT hover:underline cursor-pointer"
                       >
                         Load Example
                       </button>
                    )}
                  </div>
                  <textarea
                    id="prompt"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder={mode === 'video' ? "Describe the motion..." : "Describe your masterpiece..."}
                    className="w-full h-24 bg-black/50 border border-zinc-700 rounded-xl p-4 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-accent-DEFAULT focus:ring-1 focus:ring-accent-DEFAULT transition-all resize-none"
                  />
                </div>

                {/* Negative Prompt */}
                <div className="space-y-2">
                   <label htmlFor="negativePrompt" className="text-xs font-semibold text-red-400 uppercase tracking-wider flex items-center gap-1">
                      <Ban size={12} /> Negative Prompt
                   </label>
                   <input
                      id="negativePrompt"
                      type="text"
                      value={negativePrompt}
                      onChange={(e) => setNegativePrompt(e.target.value)}
                      placeholder="e.g. blurry, low quality, distorted, watermark"
                      className="w-full h-10 bg-black/50 border border-red-900/30 rounded-xl px-4 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500/50 transition-all"
                   />
                   {mode === 'image' && (
                      <p className="text-[10px] text-zinc-500 text-right">
                        * "16K resolution" added to positive prompt automatically
                      </p>
                  )}
                </div>

                {videoKeyRequired ? (
                    <button
                        type="button"
                        onClick={openKeySelection}
                        className="w-full py-3.5 rounded-xl font-bold text-sm uppercase tracking-wide flex items-center justify-center gap-2 bg-amber-900/30 text-amber-200 border border-amber-700/50 hover:bg-amber-900/50 transition-all"
                    >
                        <Key size={16} />
                        Select API Key for Veo
                    </button>
                ) : (
                    <button
                      type="submit"
                      disabled={isLoading || (!prompt.trim() && !inputImage)}
                      className={`
                        w-full py-3.5 rounded-xl font-bold text-sm uppercase tracking-wide flex items-center justify-center gap-2 transition-all transform duration-300
                        ${isLoading || (!prompt.trim() && !inputImage)
                          ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-800' 
                          : 'bg-zinc-900 text-white border border-zinc-600 hover:bg-zinc-800 hover:border-accent-DEFAULT hover:text-white hover:shadow-[0_0_20px_-5px_rgba(245,158,11,0.3)] active:scale-[0.98]'}
                      `}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="animate-spin" size={16} />
                          {mode === 'video' ? 'Generating Video...' : 'Rendering...'}
                        </>
                      ) : (
                        <>
                          <Sparkles size={16} className="text-accent-DEFAULT" />
                          {mode === 'video' ? 'Generate Video' : (inputImage ? 'Edit Image' : 'Generate')}
                        </>
                      )}
                    </button>
                )}

                {error && (
                  <div className="p-3 bg-red-900/20 border border-red-900/50 rounded-lg flex items-start gap-3 text-red-200 text-xs">
                    <AlertCircle size={14} className="mt-0.5 shrink-0" />
                    <p>{error}</p>
                  </div>
                )}
              </form>
            </div>
          </div>

          {/* RIGHT COLUMN: Results (8/12 columns) */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            
            {/* Results Grid */}
            {results.length > 0 ? (
                <div className={`grid gap-4 ${results.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {results.map((result) => (
                        <div key={result.id} className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                             <div className={`
                                relative w-full rounded-2xl overflow-hidden border border-zinc-700 shadow-2xl bg-black flex flex-col items-center justify-center
                                ${results.length > 1 ? 'min-h-[300px]' : 'min-h-[500px]'}
                            `}>
                                {result.type === 'video' ? (
                                    <video 
                                        controls 
                                        autoPlay 
                                        loop 
                                        className="w-full h-full object-contain"
                                        src={result.url}
                                    />
                                ) : (
                                    <>
                                        <div className="relative w-full h-full flex items-center justify-center p-2">
                                            <img 
                                                src={result.url} 
                                                alt={result.prompt}
                                                className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-lg"
                                            />
                                        </div>
                                        {/* Reuse Action */}
                                        <div className="absolute top-4 right-4 z-10">
                                            <button 
                                                onClick={() => {
                                                    setInputImage(result.url);
                                                    setPrompt("");
                                                    setMode('image');
                                                    setResults([]);
                                                }}
                                                className="flex items-center gap-2 px-3 py-2 bg-black/50 hover:bg-black/80 text-white text-xs font-medium rounded-lg backdrop-blur-md border border-white/10 transition-colors"
                                            >
                                                <ImagePlus size={14} />
                                                Edit
                                            </button>
                                        </div>
                                    </>
                                )}
                             </div>

                             {/* Download Controls for this Item */}
                             {result.type === 'image' ? (
                                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 shadow-lg">
                                    <div className="flex items-center justify-between mb-3">
                                        <h3 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                                            <Download size={12} className="text-accent-DEFAULT" /> 
                                            Pro Resolution
                                        </h3>
                                    </div>
                                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                                    {RESOLUTION_PRESETS.map((preset) => (
                                        <button
                                            key={preset.name}
                                            onClick={() => handleDownload(result, preset)}
                                            disabled={!!downloadingPreset}
                                            className={`
                                            flex flex-col items-center justify-center gap-1 p-2 rounded-lg border text-[10px] font-medium transition-all duration-300
                                            ${downloadingPreset === preset.name 
                                                ? 'bg-zinc-900 border-accent-DEFAULT text-white shadow-[0_0_10px_rgba(245,158,11,0.5)]' 
                                                : 'bg-zinc-800/30 border-zinc-700/50 text-zinc-300 hover:bg-zinc-800 hover:border-zinc-500 hover:text-white hover:shadow-[0_0_10px_rgba(255,255,255,0.1)]'}
                                            `}
                                        >
                                            {downloadingPreset === preset.name ? <Loader2 size={14} className="animate-spin" /> : getResolutionIcon(preset.name)}
                                            <span className="truncate w-full text-center">{preset.name.split(' ')[0]}</span>
                                        </button>
                                    ))}
                                    </div>
                                </div>
                             ) : (
                                 <button 
                                     onClick={() => handleDownload(result)}
                                     className="w-full py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                                 >
                                     <Download size={16} /> Download Video
                                 </button>
                             )}
                        </div>
                    ))}
                </div>
            ) : (
                /* Empty State / Loading State */
                <div className={`
                    relative w-full rounded-2xl overflow-hidden border bg-zinc-900/30 flex flex-col items-center justify-center min-h-[500px] transition-all duration-500
                    border-dashed border-zinc-800
                `}>
                    <div className="text-center p-8 space-y-6 opacity-60">
                        {isLoading ? (
                            <div className="flex flex-col items-center gap-4">
                            <div className="relative">
                                <div className="w-16 h-16 border-4 border-zinc-700 rounded-full"></div>
                                <div className="absolute top-0 left-0 w-16 h-16 border-4 border-t-accent-DEFAULT rounded-full animate-spin"></div>
                            </div>
                            <p className="text-zinc-400 text-sm animate-pulse">
                                {mode === 'video' ? 'Generating video frames (this may take a minute)...' : 'Rendering high-performance graphics...'}
                            </p>
                            </div>
                        ) : (
                            <>
                            <div className="w-20 h-20 mx-auto bg-zinc-800/50 rounded-2xl rotate-3 flex items-center justify-center mb-4 border border-zinc-700">
                                {mode === 'video' ? <Video size={32} className="text-zinc-600" /> : <RefreshCw size={32} className="text-zinc-600" />}
                            </div>
                            <div>
                                <p className="text-lg font-medium text-zinc-300">{mode === 'video' ? 'Animation Studio' : 'Wallpaper Studio'}</p>
                                <p className="text-sm text-zinc-500 max-w-xs mx-auto mt-2">
                                Select a format and enter a prompt to begin.
                                </p>
                            </div>
                            </>
                        )}
                    </div>
                </div>
            )}

          </div>
        </div>
      </main>
    </div>
  );
};

export default App;