import React, { useRef, useState } from 'react';
import { Upload, X, Image as ImageIcon } from 'lucide-react';

interface ImageUploaderProps {
  onImageSelected: (base64: string, mimeType: string) => void;
  onImageRemoved: () => void;
  selectedImage: string | null;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  onImageSelected,
  onImageRemoved,
  selectedImage,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      onImageSelected(result, file.type);
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  return (
    <div className="w-full mb-6 group">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept="image/*"
      />

      {selectedImage ? (
        <div className="relative rounded-xl overflow-hidden border border-batman-700 bg-batman-900 shadow-xl transition-all duration-300 ring-1 ring-white/5">
          <img
            src={selectedImage}
            alt="To be edited"
            className="w-full h-64 object-contain bg-batman-950/50"
          />
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
             <button
              onClick={(e) => {
                e.stopPropagation();
                onImageRemoved();
              }}
              className="bg-red-500/90 hover:bg-red-600 text-white px-5 py-2.5 rounded-full flex items-center gap-2 shadow-lg hover:shadow-red-500/20 transform transition-all hover:scale-105"
            >
              <X size={18} />
              Remove Image
            </button>
          </div>
          <div className="absolute top-3 left-3 bg-batman-950/90 text-batman-200 text-xs font-medium px-3 py-1.5 rounded-full border border-batman-700 shadow-lg">
            Reference Image
          </div>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`
            relative cursor-pointer 
            border-2 border-dashed rounded-xl p-8 
            flex flex-col items-center justify-center 
            transition-all duration-300 ease-out
            group-hover:border-batman-600
            ${isDragging 
              ? 'border-accent-DEFAULT bg-batman-800/80 scale-[1.01] shadow-accent-DEFAULT/10 shadow-lg' 
              : 'border-batman-700 bg-batman-900/30 hover:bg-batman-900/60'}
          `}
        >
          <div className={`
            w-14 h-14 rounded-full flex items-center justify-center mb-4 transition-colors
            ${isDragging ? 'bg-accent-DEFAULT text-batman-950' : 'bg-batman-800 text-batman-400 group-hover:text-batman-200 group-hover:bg-batman-700'}
          `}>
            {isDragging ? <Upload size={28} /> : <ImageIcon size={28} />}
          </div>
          <h3 className="text-base font-semibold text-batman-200 mb-1 group-hover:text-white transition-colors">
            Upload Reference Image
          </h3>
          <p className="text-xs text-batman-500 text-center max-w-[200px]">
            Drag & drop or click to browse
          </p>
        </div>
      )}
    </div>
  );
};