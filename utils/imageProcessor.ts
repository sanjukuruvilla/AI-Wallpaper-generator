
export type ExportPreset = {
  name: string;
  width?: number;
  height?: number;
  mode?: 'cover' | 'contain'; // cover = crop to fit (social), contain = resize (resolution)
  longEdge?: number; // For standard resolutions
  icon?: any; // Just for typing convenience if needed, though we handle UI separately
};

export const SOCIAL_PRESETS: ExportPreset[] = [
  { name: 'TikTok / Story', width: 1080, height: 1920, mode: 'cover' },
  { name: 'Instagram Square', width: 1080, height: 1080, mode: 'cover' },
  { name: 'Instagram Portrait', width: 1080, height: 1350, mode: 'cover' },
  { name: 'Twitter / X', width: 1200, height: 675, mode: 'cover' },
  { name: 'YouTube Thumb', width: 1280, height: 720, mode: 'cover' },
];

export const RESOLUTION_PRESETS: ExportPreset[] = [
  { name: '8K UHD', longEdge: 7680 },
  { name: '4K UHD', longEdge: 3840 },
  { name: '2K QHD', longEdge: 2560 },
  { name: '1080p FHD', longEdge: 1920 },
  { name: '720p HD', longEdge: 1280 },
  { name: '480p SD', longEdge: 854 },
  { name: '144p Low', longEdge: 256 },
];

export const processAndDownload = async (
  imageUrl: string,
  filename: string,
  preset: ExportPreset
): Promise<void> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageUrl;

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          reject(new Error("Could not get canvas context"));
          return;
        }

        let targetWidth = 0;
        let targetHeight = 0;

        // --- Logic for Standard Resolutions (Long Edge based) ---
        if (preset.longEdge) {
          const aspectRatio = img.width / img.height;
          if (img.width > img.height) {
            targetWidth = preset.longEdge;
            targetHeight = Math.round(preset.longEdge / aspectRatio);
          } else {
            targetHeight = preset.longEdge;
            targetWidth = Math.round(preset.longEdge * aspectRatio);
          }
          
          canvas.width = targetWidth;
          canvas.height = targetHeight;

          // High quality resize
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        }
        // --- Logic for Social Media (Fixed Dimensions with Crop) ---
        else if (preset.width && preset.height) {
          targetWidth = preset.width;
          targetHeight = preset.height;
          canvas.width = targetWidth;
          canvas.height = targetHeight;

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          // Background fill for safety
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, targetWidth, targetHeight);

          if (preset.mode === 'cover') {
            // "Cover" logic: Crop to fill
            const scale = Math.max(targetWidth / img.width, targetHeight / img.height);
            const x = (targetWidth / scale - img.width) / 2;
            const y = (targetHeight / scale - img.height) / 2;
            
            ctx.save();
            ctx.scale(scale, scale);
            ctx.drawImage(img, x, y);
            ctx.restore();
          } else {
            // "Contain" logic: Fit inside without cropping (letterboxing)
            const scale = Math.min(targetWidth / img.width, targetHeight / img.height);
            const x = (targetWidth - img.width * scale) / 2;
            const y = (targetHeight - img.height * scale) / 2;
            ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
          }
        }

        // Export
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error("Canvas to Blob failed"));
            return;
          }
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          resolve();
        }, 'image/png', 1.0);

      } catch (e) {
        reject(e);
      }
    };

    img.onerror = (e) => reject(new Error("Failed to load source image for processing"));
  });
};
