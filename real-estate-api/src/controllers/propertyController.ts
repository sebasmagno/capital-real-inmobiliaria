import { Request, Response } from 'express';
import { prisma } from '../config/prisma';

// Helper para parsear números opcionales desde FormData
const parseOptionalFloat = (val: any): number | null => {
  if (val === undefined || val === null || val === '' || val === 'null' || val === 'undefined') return null;
  const parsed = parseFloat(String(val));
  return isNaN(parsed) ? null : parsed;
};

const parseOptionalInt = (val: any): number | null => {
  if (val === undefined || val === null || val === '' || val === 'null' || val === 'undefined') return null;
  const parsed = parseInt(String(val), 10);
  return isNaN(parsed) ? null : parsed;
};

const parseAmenities = (val: any): string[] => {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(String).filter(Boolean);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
      } catch {
        return [];
      }
    }
    return trimmed.split(',').map(s => s.trim()).filter(Boolean);
  }
  return [];
};

// Endpoint Público: Búsqueda veloz y avanzada de propiedades (con soporte de paginación opcional)
export const getProperties = async (req: Request, res: Response) => {
  const { location, type, status, maxPrice, minBedrooms, minBathrooms, minGarages, stratum, featured, page, limit } = req.query;

  const filters: any = {};

  if (featured === 'true') {
    filters.featured = true;
  }

  if (location) {
    filters.OR = [
      { location: { contains: String(location), mode: 'insensitive' } },
      { title: { contains: String(location), mode: 'insensitive' } },
      { code: { contains: String(location), mode: 'insensitive' } }
    ];
  }
  
  if (type && type !== 'Todos') {
    filters.type = String(type);
  }

  if (status && status !== 'Todos') {
    const statusStr = String(status);
    if (statusStr === 'Venta' || statusStr === 'Alquiler') {
      filters.status = { in: [statusStr, 'Venta y Alquiler'] };
    } else {
      filters.status = statusStr;
    }
  }

  if (maxPrice && maxPrice !== 'Sin Límite') {
    const parsedPrice = parseInt(String(maxPrice).replace(/[^0-9]/g, ''), 10);
    if (!isNaN(parsedPrice)) {
      if (status === 'Alquiler') {
        filters.AND = [
          ...(filters.AND || []),
          {
            OR: [
              { status: 'Alquiler', price: { lte: parsedPrice } },
              { status: 'Venta y Alquiler', rentPrice: { lte: parsedPrice } }
            ]
          }
        ];
      } else {
        filters.price = { lte: parsedPrice };
      }
    }
  }

  if (minBedrooms && minBedrooms !== 'Todos' && Number(minBedrooms) > 0) {
    filters.bedrooms = { gte: parseInt(String(minBedrooms), 10) };
  }

  if (minBathrooms && minBathrooms !== 'Todos' && Number(minBathrooms) > 0) {
    filters.bathrooms = { gte: parseInt(String(minBathrooms), 10) };
  }

  if (minGarages && minGarages !== 'Todos' && Number(minGarages) > 0) {
    filters.garages = { gte: parseInt(String(minGarages), 10) };
  }

  if (stratum && stratum !== 'Todos' && Number(stratum) > 0) {
    filters.stratum = parseInt(String(stratum), 10);
  }

  const parsedPage = page ? Math.max(1, parseInt(String(page), 10) || 1) : null;
  const parsedLimit = limit ? Math.max(1, Math.min(100, parseInt(String(limit), 10) || 12)) : null;

  const queryOptions: any = {
    where: filters,
    include: {
      images: true,
      agent: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  };

  if (parsedLimit !== null) {
    queryOptions.take = parsedLimit;
    if (parsedPage !== null) {
      queryOptions.skip = (parsedPage - 1) * parsedLimit;
    }
  }

  const [properties, total] = await Promise.all([
    prisma.property.findMany(queryOptions),
    prisma.property.count({ where: filters })
  ]);

  const effectiveLimit = parsedLimit || total || 1;
  const effectivePage = parsedPage || 1;

  res.json({
    success: true,
    data: properties,
    pagination: {
      total,
      page: effectivePage,
      limit: effectiveLimit,
      totalPages: Math.max(1, Math.ceil(total / effectiveLimit))
    }
  });
};

// Endpoint Público: Detalle de propiedad por ID o slug amigable (ej: casa-en-pereira--uuid)
export const getPropertyById = async (req: Request, res: Response) => {
  const rawParam = String(req.params.id);
  const sepIndex = rawParam.lastIndexOf('--');
  const id = sepIndex !== -1 ? rawParam.slice(sepIndex + 2) : rawParam;

  const property = await prisma.property.findUnique({
    where: { id },
    include: {
      images: true,
      agent: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    }
  });

  if (!property) {
    return res.status(404).json({ success: false, error: 'Propiedad no encontrada' });
  }

  res.json({ success: true, data: property });
};

import { StorageService } from '../services/storageService';

// Dispara en segundo plano el Deploy Hook de Vercel (si está configurado en Render)
// para regenerar sitemap.xml y prerenderizar SSR automáticamente al crear/editar/eliminar propiedades
let rebuildTimer: ReturnType<typeof setTimeout> | null = null;
const triggerFrontendRebuild = () => {
  const hookUrl = process.env.VERCEL_DEPLOY_HOOK_URL;
  if (!hookUrl) return;

  if (rebuildTimer) {
    clearTimeout(rebuildTimer);
  }
  rebuildTimer = setTimeout(() => {
    rebuildTimer = null;
    fetch(hookUrl, { method: 'POST' })
      .then(() => console.log('[SEO] Vercel deploy hook triggered to refresh SSR & sitemap.xml'))
      .catch((err) => console.warn('[SEO] Failed to trigger Vercel deploy hook:', err?.message || err));
  }, 5000);
};

// Endpoint Privado: Crear propiedad (Requiere JWT)
export const createProperty = async (req: Request, res: Response) => {
  try {
    const agentId = String((req as any).user.id);
    const {
      code,
      title,
      description,
      price,
      rentPrice,
      adminFee,
      location,
      latitude,
      longitude,
      type,
      status,
      propertyCondition,
      bedrooms,
      bathrooms,
      garages,
      area,
      builtArea,
      stratum,
      floor,
      yearBuilt,
      amenities,
      videoUrl,
      virtualTourUrl,
      featured
    } = req.body;
    
    // Archivos de imagen subidos vía Multer (en memoria, subidos en lotes controlados para cuidar la RAM)
    const files = req.files as Express.Multer.File[];
    const imageUrls = files ? await StorageService.uploadFilesBatch(files, 'properties') : [];
    
    const imagesData = imageUrls.map(url => ({ url }));

    const generatedCode =
      code && String(code).trim().length > 0
        ? String(code).trim().toUpperCase()
        : `CR-${Math.floor(1000 + Math.random() * 9000)}`;

    const parsedSalePrice = parseOptionalFloat(price);
    const parsedRentPrice = status === 'Venta' ? null : parseOptionalFloat(rentPrice);
    const effectiveMainPrice = parsedSalePrice !== null ? parsedSalePrice : (parsedRentPrice ?? 0);

    const property = await prisma.property.create({
      data: {
        code: generatedCode,
        title,
        description,
        price: effectiveMainPrice,
        rentPrice: parsedRentPrice,
        adminFee: parseOptionalFloat(adminFee),
        location,
        latitude: parseOptionalFloat(latitude),
        longitude: parseOptionalFloat(longitude),
        type,
        status,
        propertyCondition: propertyCondition ? String(propertyCondition) : 'Excelente',
        bedrooms: parseInt(bedrooms, 10) || 0,
        bathrooms: parseInt(bathrooms, 10) || 0,
        garages: parseInt(garages, 10) || 0,
        area: parseFloat(area),
        builtArea: parseOptionalFloat(builtArea),
        stratum: parseOptionalInt(stratum),
        floor: parseOptionalInt(floor),
        yearBuilt: parseOptionalInt(yearBuilt),
        amenities: parseAmenities(amenities),
        videoUrl: videoUrl && String(videoUrl).trim() ? String(videoUrl).trim() : null,
        virtualTourUrl: virtualTourUrl && String(virtualTourUrl).trim() ? String(virtualTourUrl).trim() : null,
        featured: featured === 'true' || featured === true,
        agentId,
        images: {
          create: imagesData
        }
      },
      include: { images: true }
    });

    triggerFrontendRebuild();
    res.status(201).json({ success: true, data: property });
  } catch (error: any) {
    console.error('[createProperty] Error:', error);
    res.status(500).json({ success: false, error: error.message || 'Error al crear la propiedad' });
  }
};

// Endpoint Privado: Eliminar propiedad (y limpiar sus imágenes de Supabase Storage)
export const deleteProperty = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const user = (req as any).user;
  const agentId = String(user.id);
  const userRole = user.role;

  const property = await prisma.property.findUnique({
    where: { id },
    include: { images: true }
  });

  if (!property) {
    return res.status(404).json({ success: false, error: 'Propiedad no encontrada' });
  }

  // Verifica que sea el creador O un administrador
  if (property.agentId !== agentId && userRole !== 'ADMIN') {
    return res.status(403).json({ success: false, error: 'No tienes permiso para eliminar esta propiedad' });
  }

  // 1. Eliminar archivos físicos en Supabase Storage / disco local para no dejar imágenes huérfanas
  if (property.images && property.images.length > 0) {
    await Promise.all(property.images.map(img => StorageService.deleteFile(img.url)));
  }

  // 2. Eliminar la propiedad de la base de datos (las filas de Image se borran por onDelete: Cascade)
  await prisma.property.delete({ where: { id } });

  triggerFrontendRebuild();
  res.json({ success: true, message: 'Propiedad e imágenes eliminadas correctamente' });
};

// Endpoint Privado: Actualizar propiedad
export const updateProperty = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const user = (req as any).user;
    const agentId = String(user.id);
    const userRole = user.role;
    
    const existingProperty = await prisma.property.findUnique({ 
      where: { id },
      include: { images: true }
    });
    
    if (!existingProperty) {
      return res.status(404).json({ success: false, error: 'Propiedad no encontrada' });
    }

    if (existingProperty.agentId !== agentId && userRole !== 'ADMIN') {
      return res.status(403).json({ success: false, error: 'No tienes permiso para editar esta propiedad' });
    }

    const {
      code,
      title,
      description,
      price,
      rentPrice,
      adminFee,
      location,
      latitude,
      longitude,
      type,
      status,
      propertyCondition,
      bedrooms,
      bathrooms,
      garages,
      area,
      builtArea,
      stratum,
      floor,
      yearBuilt,
      amenities,
      videoUrl,
      virtualTourUrl,
      featured
    } = req.body;
    const files = req.files as Express.Multer.File[];
    
    const parsedSalePrice = parseOptionalFloat(price);
    const parsedRentPrice = status === 'Venta' ? null : parseOptionalFloat(rentPrice);

    const updateData: any = {
      title,
      description,
      price: parsedSalePrice !== null ? parsedSalePrice : (parsedRentPrice !== null ? parsedRentPrice : undefined),
      location,
      type,
      status,
      bedrooms: bedrooms !== undefined ? parseInt(bedrooms, 10) : undefined,
      bathrooms: bathrooms !== undefined ? parseInt(bathrooms, 10) : undefined,
      garages: garages !== undefined ? parseInt(garages, 10) || 0 : undefined,
      area: area ? parseFloat(area) : undefined,
      featured: featured !== undefined ? featured === 'true' || featured === true : undefined,
    };

    if (rentPrice !== undefined || status === 'Venta') {
      updateData.rentPrice = status === 'Venta' ? null : parsedRentPrice;
    }

    if (code !== undefined) {
      updateData.code = code && String(code).trim() ? String(code).trim().toUpperCase() : existingProperty.code;
    }
    if (propertyCondition !== undefined) {
      updateData.propertyCondition = propertyCondition ? String(propertyCondition) : 'Excelente';
    }
    if (adminFee !== undefined) {
      updateData.adminFee = parseOptionalFloat(adminFee);
    }
    if (builtArea !== undefined) {
      updateData.builtArea = parseOptionalFloat(builtArea);
    }
    if (stratum !== undefined) {
      updateData.stratum = parseOptionalInt(stratum);
    }
    if (floor !== undefined) {
      updateData.floor = parseOptionalInt(floor);
    }
    if (yearBuilt !== undefined) {
      updateData.yearBuilt = parseOptionalInt(yearBuilt);
    }
    if (amenities !== undefined) {
      updateData.amenities = parseAmenities(amenities);
    }
    if (videoUrl !== undefined) {
      updateData.videoUrl = videoUrl && String(videoUrl).trim() && videoUrl !== 'null' ? String(videoUrl).trim() : null;
    }
    if (virtualTourUrl !== undefined) {
      updateData.virtualTourUrl = virtualTourUrl && String(virtualTourUrl).trim() && virtualTourUrl !== 'null' ? String(virtualTourUrl).trim() : null;
    }
    if (latitude !== undefined) {
      updateData.latitude = parseOptionalFloat(latitude);
    }
    if (longitude !== undefined) {
      updateData.longitude = parseOptionalFloat(longitude);
    }

    // Gestión inteligente de imágenes al editar:
    // Permite conservar imágenes actuales seleccionadas (keptImageUrls), borrar de Supabase las descartadas y sumar las nuevas
    const rawKeptImages = req.body.keptImageUrls;
    let keptUrls: string[] | null = null;
    if (rawKeptImages !== undefined) {
      keptUrls = parseAmenities(rawKeptImages);
    }

    if (keptUrls !== null) {
      // Identificar qué imágenes existentes fueron eliminadas por el usuario en el formulario
      const imagesToDelete = existingProperty.images.filter(img => !keptUrls!.includes(img.url));
      if (imagesToDelete.length > 0) {
        await Promise.all(imagesToDelete.map(img => StorageService.deleteFile(img.url)));
        await prisma.image.deleteMany({
          where: {
            id: { in: imagesToDelete.map(img => img.id) }
          }
        });
      }

      // Si además subió archivos nuevos, los subimos en lotes y los agregamos a la propiedad
      if (files && files.length > 0) {
        const newImageUrls = await StorageService.uploadFilesBatch(files, 'properties');
        updateData.images = {
          create: newImageUrls.map(url => ({ url }))
        };
      }
    } else if (files && files.length > 0) {
      // Comportamiento fallback si no se envió keptImageUrls: reemplazar todas
      await Promise.all(existingProperty.images.map(img => StorageService.deleteFile(img.url)));
      await prisma.image.deleteMany({ where: { propertyId: id } });

      const imageUrls = await StorageService.uploadFilesBatch(files, 'properties');
      updateData.images = {
        create: imageUrls.map(url => ({ url }))
      };
    }

    const property = await prisma.property.update({
      where: { id },
      data: updateData,
      include: { images: true }
    });

    triggerFrontendRebuild();
    res.json({ success: true, data: property });
  } catch (error: any) {
    console.error('[updateProperty] Error:', error);
    res.status(500).json({ success: false, error: error.message || 'Error al actualizar' });
  }
};
