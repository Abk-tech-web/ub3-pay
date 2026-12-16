import { getDeviceId } from "../utils/device";
import { DeviceEventEmitter } from "react-native";
import { auth } from "./firebase";

async function authHeader() {
  try {
    const u = auth.currentUser;
    if (!u) return {};
    return { Authorization: "Bearer " + (await u.getIdToken()), "x-device-id": await getDeviceId() };
  } catch (e) {
    return {};
  }
}

const BASE_URL = "https://ub3-pay-backend.onrender.com";

async function apiPost(path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || "Request failed");
    err.status = res.status;
    err.code = data.error;
    if (data.error === "device_not_verified") { err.message = "Confirm this device with the code sent to your email, then try again."; DeviceEventEmitter.emit("ub3:device"); }
    throw err;
  }
  return data;
}

async function apiGet(path) {
  const res = await fetch(`${BASE_URL}${path}`, { headers: await authHeader() });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || "Request failed");
    err.status = res.status;
    err.code = data.error;
    if (data.error === "device_not_verified") { err.message = "Confirm this device with the code sent to your email, then try again."; DeviceEventEmitter.emit("ub3:device"); }
    throw err;
  }
  return data;
}

async function apiDelete(path) {
  const res = await fetch(`${BASE_URL}${path}`, { method: "DELETE", headers: await authHeader() });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || "Request failed");
    err.status = res.status;
    err.code = data.error;
    if (data.error === "device_not_verified") { err.message = "Confirm this device with the code sent to your email, then try again."; DeviceEventEmitter.emit("ub3:device"); }
    throw err;
  }
  return data;
}

export { apiGet, apiPost, apiDelete, BASE_URL };
