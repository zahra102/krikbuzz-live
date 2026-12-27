import api from "./api.js";
export const getMatches = () => api.get("/api/matches");
export const getBalls = (id, since = 0) => api.get(`/api/matches/${id}/balls`, { params: { since } });
