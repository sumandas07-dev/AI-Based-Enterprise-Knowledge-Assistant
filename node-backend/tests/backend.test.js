import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "test-access-secret-123456";
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "test-refresh-secret-123456";

import { cacheStore, getRedisStatus } from "../src/config/redisDB.js";
import { createAdmin, verifyOtp } from "../src/services/auth.service.js";
import { uploadDocument, deleteDocument } from "../src/services/document.service.js";
import Admin from "../src/models/admin.schema.js";
import Document from "../src/models/document.schema.js";
import { createApp } from "../src/server.js";

test("Redis fallback cacheStore supports set/get/del/incr", async () => {
    const status = getRedisStatus();
    assert.equal(typeof status.connected, "boolean");

    await cacheStore.set("unit:key", "hello", { EX: 60 });
    assert.equal(await cacheStore.get("unit:key"), "hello");

    const n1 = await cacheStore.incr("unit:counter", 60);
    const n2 = await cacheStore.incr("unit:counter", 60);
    assert.equal(n1, 1);
    assert.equal(n2, 2);

    await cacheStore.del("unit:key");
    await cacheStore.del("unit:counter");
    assert.equal(await cacheStore.get("unit:key"), null);
});

test("createAdmin blocks unauthenticated public signup when an admin already exists", async () => {
    const origCount = Admin.countDocuments;
    Admin.countDocuments = async () => 1;
    try {
        await assert.rejects(
            () =>
                createAdmin(
                    {
                        company_name: "Acme",
                        name: "Attacker Admin",
                        email: "attacker@example.com",
                        password: "StrongPassword123!",
                    },
                    null
                ),
            (err) => err.statusCode === 403
        );
    } finally {
        Admin.countDocuments = origCount;
    }
});

test("createAdmin allows signup when requester is an authenticated admin", async () => {
    const origCount = Admin.countDocuments;
    const origFindOne = Admin.findOne;
    const origCreate = Admin.create;

    Admin.countDocuments = async () => 1;
    Admin.findOne = async () => null;
    Admin.create = async (data) => ({ _id: "admin-new-id", ...data });

    try {
        const res = await createAdmin(
            {
                company_name: "Acme",
                name: "Second Admin",
                email: "second@example.com",
                password: "StrongPassword123!",
            },
            { userId: "admin-1", role: "admin" }
        );
        assert.equal(res.adminId, "admin-new-id");
    } finally {
        Admin.countDocuments = origCount;
        Admin.findOne = origFindOne;
        Admin.create = origCreate;
    }
});

test("verifyOtp locks out after 5 failed attempts", async () => {
    const email = "otp-test@example.com";
    const hashed = crypto.createHash("sha256").update("123456").digest("hex");
    await cacheStore.set(`otp:employee:${email}`, hashed, { EX: 300 });
    await cacheStore.del(`otp-attempts:employee:${email}`);

    for (let i = 0; i < 4; i++) {
        await assert.rejects(
            () => verifyOtp({ loginType: "employee", email, otp: "000000" }),
            (err) => err.statusCode === 400
        );
    }

    await assert.rejects(
        () => verifyOtp({ loginType: "employee", email, otp: "000000" }),
        (err) => err.statusCode === 429
    );

    assert.equal(await cacheStore.get(`otp:employee:${email}`), null);
});

test("uploadDocument rejects non-PDF buffer magic bytes", async () => {
    await assert.rejects(
        () => uploadDocument(Buffer.from("<html>not a pdf</html>"), "fake.pdf", "admin-1"),
        (err) => err.statusCode === 400 && /Invalid PDF/i.test(err.message)
    );
});

test("deleteDocument aborts MongoDB deletion if AI vector service is unreachable", async () => {
    const origFindById = Document.findById;
    const origDeleteOne = Document.deleteOne;
    let deletedInMongo = false;

    Document.findById = async (id) => ({
        _id: id,
        filename: "sample.pdf",
        cloudinaryUrl: "https://res.cloudinary.com/demo/raw/upload/v1/documents/sample.pdf",
    });
    Document.deleteOne = async () => {
        deletedInMongo = true;
    };

    try {
        // Port 59999 should fail connection unless something is running there
        const prevUrl = process.env.AI_SERVICE_URL;
        await assert.rejects(() => deleteDocument("507f1f77bcf86cd799439011"));
        assert.equal(deletedInMongo, false);
        if (prevUrl) process.env.AI_SERVICE_URL = prevUrl;
    } finally {
        Document.findById = origFindById;
        Document.deleteOne = origDeleteOne;
    }
});

test("Express app health endpoint and route registration work", async () => {
    const origCount = Admin.countDocuments;
    Admin.countDocuments = async () => 1;
    const app = createApp();
    const server = app.listen(0);
    const { port } = server.address();

    try {
        const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
        assert.equal(healthRes.status, 200);
        const body = await healthRes.json();
        assert.equal(body.status, "ok");
        assert.equal(body.service, "node-backend");
        assert.ok(["connected", "disconnected"].includes(body.redis));

        const unauthRes = await fetch(`http://127.0.0.1:${port}/api/saved-answers`);
        assert.equal(unauthRes.status, 401);

        const setupRes = await fetch(`http://127.0.0.1:${port}/api/auth/setup-status`);
        assert.equal(setupRes.status, 200);
        const setupBody = await setupRes.json();
        assert.equal(setupBody.adminExists, true);
    } finally {
        Admin.countDocuments = origCount;
        server.closeAllConnections?.();
        server.close();
    }
});
