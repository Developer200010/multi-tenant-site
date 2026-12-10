import api from './api';
import { compressImage } from '../utils/compressImage';

const data = (r) => r.data;

// Public guest site
export const publicApi = {
  meta: () => api.get('/public/meta').then(data),
  properties: (params) => api.get('/public/properties', { params }).then(data),
  property: (slug) => api.get(`/public/properties/${encodeURIComponent(slug)}`).then(data),
  storefronts: (params) => api.get('/public/storefronts', { params }).then(data),
  storefront: (slug) => api.get(`/public/storefronts/${encodeURIComponent(slug)}`).then(data),
  sendInquiry: (slug, body) => api.post(`/public/storefronts/${encodeURIComponent(slug)}/inquiries`, body).then(data),
  legalVersions: () => api.get('/public/legal').then(data),
  legalView: (body) => api.post('/public/legal/view', body),
};

// Owner: list of properties (table) + create from the wizard
export const propertiesApi = {
  list: () => api.get('/owner/properties').then(data),
  create: (body) => api.post('/owner/properties', body).then(data),
  remove: (id) => api.delete(`/owner/properties/${id}`),
};

// Owner: storefronts ("mini websites" that group properties)
export const storefrontsApi = {
  list: () => api.get('/owner/storefronts').then(data),
  create: (body) => api.post('/owner/storefronts', body).then(data),
};

export const storefrontApi = (id) => {
  const base = `/owner/storefronts/${id}`;
  // Shrinks each image, then sends one per request: hosting (Vercel) caps a request at 4.5 MB.
  // Resolves with the last response, which holds the updated storefront.
  const upload = async (path, field, files, onProgress) => {
    const list = [...files];
    let last;
    for (let i = 0; i < list.length; i += 1) {
      const form = new FormData();
      form.append(field, await compressImage(list[i]));
      last = await api.post(`${base}/${path}`, form, {
        onUploadProgress: (e) => onProgress?.(Math.round(((i + (e.loaded / (e.total || 1))) / list.length) * 100)),
      }).then(data);
    }
    return last;
  };
  return {
    get: () => api.get(base).then(data),
    update: (body) => api.patch(base, body).then(data),
    remove: () => api.delete(base),
    publish: () => api.post(`${base}/publish`).then(data),
    unpublish: () => api.post(`${base}/unpublish`).then(data),
    uploadLogo: (file) => upload('logo', 'logo', [file]),
    removeLogo: () => api.delete(`${base}/logo`).then(data),
    uploadSlides: (files, onProgress) => upload('slides', 'slides', files, onProgress),
    updateSlide: (slideId, body) => api.patch(`${base}/slides/${slideId}`, body).then(data),
    reorderSlides: (order) => api.put(`${base}/slides/order`, { order }).then(data),
    deleteSlide: (slideId) => api.delete(`${base}/slides/${slideId}`).then(data),
    inquiries: (params) => api.get(`${base}/inquiries`, { params }).then(data),
    markInquiry: (inqId, read) => api.patch(`${base}/inquiries/${inqId}`, { read }).then(data),
    deleteInquiry: (inqId) => api.delete(`${base}/inquiries/${inqId}`),
  };
};

// Owner: one property & its rooms → propertyApi(id).update(...)
export const propertyApi = (id) => {
  const base = `/owner/properties/${id}`;
  return {
    get: () => api.get(base).then(data),
    update: (body) => api.patch(base, body).then(data),
    publish: () => api.post(`${base}/publish`).then(data),
    unpublish: () => api.post(`${base}/unpublish`).then(data),
    completeSetup: () => api.post(`${base}/complete-setup`).then(data),
    uploadPhotos: (files, onProgress) => {
      const form = new FormData();
      [...files].forEach((f) => form.append('photos', f));
      return api.post(`${base}/photos`, form, {
        onUploadProgress: (e) => onProgress?.(Math.round((e.loaded / (e.total || 1)) * 100)),
      }).then(data);
    },
    reorderPhotos: (order) => api.put(`${base}/photos/order`, { order }).then(data),
    captionPhoto: (photoId, caption) => api.patch(`${base}/photos/${photoId}`, { caption }).then(data),
    deletePhoto: (photoId) => api.delete(`${base}/photos/${photoId}`).then(data),
    rooms: () => api.get(`${base}/rooms`).then(data),
    createRoom: (body) => api.post(`${base}/rooms`, body).then(data),
    updateRoom: (roomId, body) => api.patch(`${base}/rooms/${roomId}`, body).then(data),
    deleteRoom: (roomId) => api.delete(`${base}/rooms/${roomId}`),
  };
};

// Super admin
export const adminApi = {
  consents: (params) => api.get('/admin/consents', { params }).then(data),
  travellerConsent: (id) => api.get(`/admin/travellers/${id}/consent`).then(data),
  stats: () => api.get('/admin/stats').then(data),
  owners: (params) => api.get('/admin/owners', { params }).then(data),
  owner: (id) => api.get(`/admin/owners/${id}`).then(data),
  createOwner: (body) => api.post('/admin/owners', body).then(data),
  updateOwner: (id, body) => api.patch(`/admin/owners/${id}`, body).then(data),
  approveOwner: (id) => api.post(`/admin/owners/${id}/approve`).then(data),
  rejectOwner: (id, reason) => api.post(`/admin/owners/${id}/reject`, { reason }).then(data),
  suspendOwner: (id, reason) => api.post(`/admin/owners/${id}/suspend`, { reason }).then(data),
  reactivateOwner: (id) => api.post(`/admin/owners/${id}/reactivate`).then(data),
  deleteOwner: (id) => api.delete(`/admin/owners/${id}`),
  travellers: (params) => api.get('/admin/travellers', { params }).then(data),
  updateTraveller: (id, body) => api.patch(`/admin/travellers/${id}`, body).then(data),
  deleteTraveller: (id) => api.delete(`/admin/travellers/${id}`),
  storefronts: (params) => api.get('/admin/storefronts', { params }).then(data),
  storefront: (id) => api.get(`/admin/storefronts/${id}`).then(data),
  moderateStorefront: (id, body) => api.patch(`/admin/storefronts/${id}`, body).then(data),
  properties: (params) => api.get('/admin/properties', { params }).then(data),
  moderateProperty: (id, body) => api.patch(`/admin/properties/${id}`, body).then(data),
  categories: () => api.get('/admin/categories').then(data),
  createCategory: (body) => api.post('/admin/categories', body).then(data),
  updateCategory: (id, body) => api.patch(`/admin/categories/${id}`, body).then(data),
  deleteCategory: (id) => api.delete(`/admin/categories/${id}`),
  payments: (params) => api.get('/admin/payments', { params }).then(data),
  audit: (params) => api.get('/admin/audit', { params }).then(data),
};
