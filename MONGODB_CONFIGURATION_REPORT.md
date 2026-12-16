# MongoDB Atlas Configuration Report — Smart Hospital Resource Management System

**Branch:** `fix/p0-security-vulnerabilities`  
**Date:** 2026-12-15  
**Overall Connection Status:** **FAILED — Node.js `c-ares` DNS SRV Refused (`127.0.0.1`)**

---

## 1. Verification Results

| Category | Status | Details / Evidence |
|---|---|---|
| **DNS Status** | **PARTIAL / NODE BLOCKED** | Windows DNS SRV lookup succeeded for the user, **however** Node.js `dns.getServers()` returns `['127.0.0.1']`. Node's `c-ares` resolver sends `_mongodb._tcp.cluster0.4sf8f6w.mongodb.net` SRV queries to `127.0.0.1:53`, failing with `querySrv ECONNREFUSED`. |
| **TCP Connectivity Status** | **PASS (User-Verified)** | User verified `True` on port `27017` for `ac-jwbtgfu-shard-00-00.4sf8f6w.mongodb.net`, `...-01...`, and `...-02...`. |
| **Mongoose Connection Status** | **FAIL** | `mongoose.connect(process.env.MONGODB_URI)` failed at DNS SRV resolution (`Error: querySrv ECONNREFUSED _mongodb._tcp.cluster0.4sf8f6w.mongodb.net`) before reaching TCP/TLS. |
| **Authentication Status** | **NOT TESTED** | Connection aborted during DNS SRV lookup before authentication handshake. |
| **Read / Write Test Results** | **NOT TESTED** | Blocked by Mongoose connection failure. |
| **Backend Startup Status** | **NOT TESTED** | Blocked by Mongoose connection failure (`connectDB()` exits with code `1` cleanly without exposing credentials). |

---

## 2. Error Category & Root Cause

- **Error Category**: **DNS Resolution Error (Node.js `c-ares` default `127.0.0.1` DNS server)** — not a credential, TLS, or Atlas IP-whitelist error.
- **Root Cause**: `MONGODB_URI` in `backend/.env` uses the `mongodb+srv://` scheme, which forces the MongoDB Node.js driver to call `dns.promises.resolveSrv(...)`. Because `dns.getServers()` in Node.js reports `['127.0.0.1']` on this Windows environment, Node.js cannot resolve `SRV` records even though Windows PowerShell (`Resolve-DnsName`) and TCP `27017` succeed.

---

## 3. Recommended Fix (Next Step)

1. **Use the Standard `mongodb://` Connection String in `backend/.env` (Recommended)**:
   - In **MongoDB Atlas → Database → Connect → Drivers**, select **Node.js** and choose **Version 2.2.12 or later** to get the standard `mongodb://` URI listing the 3 shard hosts (`ac-jwbtgfu-shard-00-00.4sf8f6w.mongodb.net:27017`, `...-01...`, `...-02...`) with `?ssl=true&replicaSet=atlas-...&authSource=admin`.
   - Replace `MONGODB_URI` in `backend/.env` with that standard `mongodb://` URI. This skips `dns.resolveSrv` completely and uses the working TCP `27017` endpoints directly.
2. **Alternative (System IPv4 DNS)**:
   - Configure an explicit IPv4 DNS server (e.g., `8.8.8.8` / `1.1.1.1`) on your active Windows network adapter so Node.js `dns.getServers()` no longer defaults to `127.0.0.1`.
