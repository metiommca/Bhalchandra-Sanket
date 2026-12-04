import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../../backend/config/database.ts';
import { seedDatabaseIfEmpty } from '../../backend/seeds/seedDatabase.ts';

const TEST_PORT = 27019;
const MONGOD_BIN =
  process.env.MONGOD_PATH || 'C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe';

function waitForPort(port: number, host = '127.0.0.1', timeoutMs = 20000): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.createConnection({ port, host });
      socket.once('connect', () => {
        socket.end();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timed out waiting for mongod on ${host}:${port}`));
          return;
        }
        setTimeout(attempt, 200);
      });
    };
    attempt();
  });
}

export interface TestMongoContext {
  uri: string;
  stop: () => Promise<void>;
}

export async function startTestMongoReplicaSet(): Promise<TestMongoContext> {
  if (process.env.TEST_MONGODB_URI) {
    await connectDatabase(process.env.TEST_MONGODB_URI);
    await mongoose.connection.dropDatabase();
    await seedDatabaseIfEmpty();
    return {
      uri: process.env.TEST_MONGODB_URI,
      stop: async () => {
        await disconnectDatabase();
      },
    };
  }

  const dbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'medistock-mongo-test-'));
  const proc: ChildProcess = spawn(
    MONGOD_BIN,
    [
      '--port',
      String(TEST_PORT),
      '--dbpath',
      dbPath,
      '--replSet',
      'rs0',
      '--bind_ip',
      '127.0.0.1',
      '--quiet',
    ],
    { stdio: 'ignore' }
  );

  await waitForPort(TEST_PORT);

  // Connect directly to initiate single-node replica set
  const adminUri = `mongodb://127.0.0.1:${TEST_PORT}/admin?directConnection=true`;
  await mongoose.connect(adminUri);
  try {
    await mongoose.connection.db!.admin().command({
      replSetInitiate: {
        _id: 'rs0',
        members: [{ _id: 0, host: `127.0.0.1:${TEST_PORT}` }],
      },
    });
  } catch {
    // Ignore if already initiated
  }

  // Wait until node becomes primary
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
    if (hello.isWritablePrimary) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  await mongoose.disconnect();

  const uri = `mongodb://127.0.0.1:${TEST_PORT}/medistock_test?replicaSet=rs0`;
  await connectDatabase(uri);
  await seedDatabaseIfEmpty();

  return {
    uri,
    stop: async () => {
      await disconnectDatabase();
      proc.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 500));
      try {
        fs.rmSync(dbPath, { recursive: true, force: true });
      } catch {
        // Ignore Windows file lock cleanup race
      }
    },
  };
}
