import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const apiClient = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Single-flight refresh lock to prevent concurrent 401 refresh storms
let refreshPromise = null;

const SKIP_REFRESH_PATHS = [
  '/auth/admin/login',
  '/auth/employee/login',
  '/auth/admin/signup',
  '/auth/admin/refresh',
  '/auth/employee/refresh',
  '/auth/admin/logout',
  '/auth/employee/logout',
  '/auth/admin/forgot-password',
  '/auth/employee/forgot-password',
  '/auth/admin/verify-otp',
  '/auth/employee/verify-otp',
  '/auth/admin/reset-password',
  '/auth/employee/reset-password',
];

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url || '';

    const shouldSkip = SKIP_REFRESH_PATHS.some((path) => requestUrl.includes(path));

    if (status === 401 && !originalRequest?._retry && !shouldSkip) {
      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = apiClient.post('/auth/employee/refresh').finally(() => {
            refreshPromise = null;
          });
        }
        await refreshPromise;
        return apiClient(originalRequest);
      } catch (refreshError) {
        window.dispatchEvent(new CustomEvent('auth:session-expired'));
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export const extractErrorMessage = (error, fallback = 'An unexpected error occurred.') => {
  if (!error) return fallback;
  if (error.response?.data?.message) return error.response.data.message;
  if (error.response?.data?.detail) return error.response.data.detail;
  if (error.code === 'ERR_NETWORK') {
    return 'Cannot reach the server. Please verify that the backend service is running.';
  }
  return error.message || fallback;
};

export const authApi = {
  getSetupStatus: async () => {
    const res = await apiClient.get('/auth/setup-status');
    return res.data;
  },
  getCurrentUser: async () => {
    try {
      const res = await apiClient.get('/auth/me');
      return res.data?.user || null;
    } catch {
      return null;
    }
  },
  signupAdmin: async (companyName, name, email, password, setupSecret = '') => {
    const response = await apiClient.post('/auth/admin/signup', {
      company_name: companyName,
      name,
      email,
      password,
      ...(setupSecret ? { setupSecret } : {}),
    });
    return response.data;
  },
  login: async (email, password, role) => {
    const response = await apiClient.post(`/auth/${role}/login`, {
      email,
      password,
      loginType: role,
    });
    return response.data;
  },
  logout: async (role = 'employee') => {
    await apiClient.post(`/auth/${role}/logout`);
  },
  forgotPassword: async (email, role) => {
    const response = await apiClient.post(`/auth/${role}/forgot-password`, {
      email,
      loginType: role,
    });
    return response.data;
  },
  verifyOtp: async (email, otp, role) => {
    const response = await apiClient.post(`/auth/${role}/verify-otp`, {
      email,
      otp,
      loginType: role,
    });
    return response.data;
  },
  resetPassword: async (email, resetToken, newPassword, role) => {
    const response = await apiClient.post(`/auth/${role}/reset-password`, {
      email,
      resetToken,
      newPassword,
      loginType: role,
    });
    return response.data;
  },
  resetPasswordFirstLogin: async (email, currentPassword, newPassword, role) => {
    const response = await apiClient.post(`/auth/${role}/reset-password`, {
      email,
      currentPassword,
      newPassword,
      loginType: role,
    });
    return response.data;
  },
};

export const chatApi = {
  sendMessage: async (question, conversationId = undefined, documentId = null) => {
    const response = await apiClient.post(
      '/chat',
      {
        question,
        conversationId,
        document_id: documentId || null,
      },
      { timeout: 130000 }
    );
    return response.data;
  },
  regenerateMessage: async (chatId, documentId = undefined) => {
    const response = await apiClient.post(
      `/chats/${chatId}/regenerate`,
      documentId !== undefined ? { document_id: documentId || null } : {},
      { timeout: 130000 }
    );
    return response.data;
  },
};

export const historyApi = {
  getHistory: async () => {
    const res = await apiClient.get('/history');
    const rawChats = res.data?.chats || (Array.isArray(res.data) ? res.data : []);
    return rawChats.map((c) => {
      const dateObj = new Date(c.updatedAt || c.createdAt || Date.now());
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfDate = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
      const diffDays = Math.round((startOfToday - startOfDate) / (1000 * 60 * 60 * 24));

      let group = 'Earlier';
      if (diffDays === 0) group = 'Today';
      else if (diffDays === 1) group = 'Yesterday';
      else if (diffDays <= 7) group = 'Previous 7 days';

      return {
        id: c._id || c.id,
        title: c.title || 'Untitled Session',
        documentId: c.documentId || null,
        date: dateObj.toISOString(),
        group,
      };
    });
  },
  getConversation: async (id) => {
    const res = await apiClient.get(`/history/${id}`);
    const rawChat = res.data?.chat;
    const rawMessages = res.data?.messages || [];
    return {
      id: rawChat?._id || id,
      title: rawChat?.title || 'Chat Session',
      documentId: rawChat?.documentId || null,
      messages: rawMessages.map((m) => ({
        id: m._id || m.id,
        sender: m.role || m.sender || 'assistant',
        role: m.role || m.sender,
        content: m.content,
        sources: m.sources || [],
        createdAt: m.createdAt || new Date().toISOString(),
      })),
    };
  },
  renameConversation: async (id, title) => {
    const res = await apiClient.put(`/history/${id}`, { title });
    return res.data;
  },
  deleteConversation: async (id) => {
    await apiClient.delete(`/history/${id}`);
  },
};

export const savedAnswersApi = {
  getSavedAnswers: async () => {
    const res = await apiClient.get('/saved-answers');
    return res.data?.savedAnswers || [];
  },
  saveAnswer: async ({ chatId, question, answer, sources, note }) => {
    const res = await apiClient.post('/saved-answers', {
      chatId,
      question,
      answer,
      sources,
      note,
    });
    return res.data?.savedAnswer;
  },
  deleteSavedAnswer: async (id) => {
    await apiClient.delete(`/saved-answers/${id}`);
  },
};

export const documentApi = {
  uploadDocument: async (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post('/documents', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 200000,
      onUploadProgress,
    });
    return res.data;
  },
  retryDocument: async (id) => {
    const res = await apiClient.post(`/documents/${id}/retry`, {}, { timeout: 200000 });
    return res.data;
  },
  getDocuments: async () => {
    const res = await apiClient.get('/documents');
    return res.data?.documents || [];
  },
  getDocument: async (id) => {
    const res = await apiClient.get(`/documents/${id}`);
    return res.data?.document;
  },
  deleteDocument: async (id) => {
    await apiClient.delete(`/documents/${id}`);
  },
};

export const employeeApi = {
  getEmployees: async (search = '') => {
    const res = await apiClient.get(`/employees?search=${encodeURIComponent(search)}`);
    return res.data?.employees || [];
  },
  getEmployee: async (id) => {
    const res = await apiClient.get(`/employees/${id}`);
    return res.data?.employee;
  },
  createEmployee: async (empData) => {
    const res = await apiClient.post('/employees', empData);
    return res.data;
  },
  updateEmployee: async (id, empData) => {
    const res = await apiClient.put(`/employees/${id}`, empData);
    return res.data;
  },
  toggleStatus: async (id) => {
    const res = await apiClient.put(`/employees/${id}/toggle-status`);
    return res.data;
  },
  deleteEmployee: async (id) => {
    const res = await apiClient.delete(`/employees/${id}`);
    return res.data;
  },
  importEmployees: async (file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post('/employees/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
    return res.data;
  },
};

export const statisticsApi = {
  getStatistics: async () => {
    const res = await apiClient.get('/statistics');
    return res.data?.statistics;
  },
};

export const settingsApi = {
  getSettings: async () => {
    const res = await apiClient.get('/settings');
    return res.data;
  },
  updateSettings: async (settings) => {
    const res = await apiClient.put('/settings', settings);
    return res.data;
  },
};
