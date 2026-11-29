import { supabase } from '../config/supabase';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs/promises';
import path from 'path';

export class StorageService {
  private static BUCKET_NAME = 'real-estate-uploads';

  /**
   * Sube un archivo a Supabase Storage (o a /uploads local si no hay credenciales) y retorna la URL pública
   */
  static async uploadFile(file: Express.Multer.File, folder: string = 'general'): Promise<string> {
    const fileExt = (file.originalname.split('.').pop() || 'webp').toLowerCase();
    const fileName = `${uuidv4()}.${fileExt}`;
    const filePath = `${folder}/${fileName}`;

    try {
      if (!supabase) {
        const localDir = path.join(__dirname, '../../uploads', folder);
        await fs.mkdir(localDir, { recursive: true });
        await fs.writeFile(path.join(localDir, fileName), file.buffer);
        return `/uploads/${filePath}`;
      }

      const { error } = await supabase.storage
        .from(this.BUCKET_NAME)
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: false
        });

      if (error) {
        console.error('[StorageService] Error subiendo archivo:', error);
        throw new Error('No se pudo subir la imagen a la nube');
      }

      // Obtener URL pública
      const { data: publicUrlData } = supabase.storage
        .from(this.BUCKET_NAME)
        .getPublicUrl(filePath);

      return publicUrlData.publicUrl;
    } finally {
      // Liberar el buffer en RAM inmediatamente después de subir el archivo
      (file as any).buffer = null;
    }
  }

  /**
   * Sube múltiples archivos en lotes controlados (máx. 3 en paralelo) para evitar picos de memoria RAM
   */
  static async uploadFilesBatch(files: Express.Multer.File[], folder: string = 'general', batchSize = 3): Promise<string[]> {
    if (!files || files.length === 0) return [];
    const urls: string[] = [];
    for (let i = 0; i < files.length; i += batchSize) {
      const chunk = files.slice(i, i + batchSize);
      const chunkUrls = await Promise.all(chunk.map(file => this.uploadFile(file, folder)));
      urls.push(...chunkUrls);
    }
    return urls;
  }

  /**
   * Elimina un archivo de Supabase Storage (o local) mediante su URL
   */
  static async deleteFile(url: string): Promise<void> {
    try {
      if (!supabase || url.startsWith('/uploads/')) {
        const relativePath = url.replace(/^\/uploads\//, '');
        const localFilePath = path.join(__dirname, '../../uploads', relativePath);
        await fs.unlink(localFilePath).catch(() => {});
        return;
      }

      // Extraer el path relativo de la URL pública de Supabase
      // Formato típico: https://xxx.supabase.co/storage/v1/object/public/bucket-name/folder/file.jpg
      const parts = url.split(`${this.BUCKET_NAME}/`);
      if (parts.length < 2) return;
      
      const filePath = parts[1];
      const { error } = await supabase.storage
        .from(this.BUCKET_NAME)
        .remove([filePath]);

      if (error) {
        console.error('[StorageService] Error eliminando archivo:', error);
      }
    } catch (err) {
      console.error('[StorageService] Error procesando eliminación:', err);
    }
  }
}
