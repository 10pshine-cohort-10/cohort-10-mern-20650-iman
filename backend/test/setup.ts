process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "silent";
process.env.JWT_SECRET = "test-only-secret-0123456789abcdef";
process.env.JWT_EXPIRES_IN = "7d";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/notes_test";
process.env.CLIENT_URL = "http://localhost:5173";
