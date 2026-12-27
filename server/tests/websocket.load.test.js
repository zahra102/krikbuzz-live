import { describe, it, expect } from "vitest";
import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
import {
  broadcastBall,
  registerClient,
  unregisterClient
} from "../src/websocket/matchHub.js";

describe("WebSocket 50-client sustained broadcast test", () => {
  it("delivers 100 consecutive balls to all 50 clients", async () => {
    const httpServer = createServer();
    const matchId = "load-test-100";
    const clients = [];
    let wss;

    try {
      await new Promise((resolve, reject) => {
        httpServer.once("error", reject);
        httpServer.listen(0, "127.0.0.1", resolve);
      });

      const port = httpServer.address().port;
      wss = new WebSocketServer({ server: httpServer });

      wss.on("connection", (socket) => {
        registerClient(matchId, socket);
      });

      for (let i = 0; i < 50; i++) {
        const client = new WebSocket(`ws://127.0.0.1:${port}`);

        await new Promise((resolve, reject) => {
          client.once("open", resolve);
          client.once("error", reject);
        });

        clients.push(client);
      }

      console.log("Connected clients:", clients.length);

      const received = clients.map(() => []);

      clients.forEach((client, index) => {
        client.on("message", (data) => {
          received[index].push(JSON.parse(data.toString()).seq);
        });
      });

      const start = performance.now();

      for (let seq = 1; seq <= 100; seq++) {
        broadcastBall(
          {
            matchId,
            id: `load-ball-${seq}`,
            seq,
            innings: 1
          },
          { runs: seq % 7, wickets: 0 }
        );
      }

      await Promise.all(
        clients.map((client, index) =>
          new Promise((resolve, reject) => {
            const check = () => {
              if (received[index].length === 100) {
                resolve();
              } else if (client.readyState !== WebSocket.OPEN) {
                reject(new Error(`Client ${index + 1} disconnected`));
              } else {
                setTimeout(check, 10);
              }
            };
            check();
            setTimeout(() => reject(new Error(`Client ${index + 1} timed out`)), 5000);
          })
        )
      );

      const latency = performance.now() - start;
      const expected = Array.from({ length: 100 }, (_, i) => i + 1);

      for (const sequences of received) {
        expect(sequences).toEqual(expected);
      }

      console.log("Total messages delivered:", received.reduce((sum, list) => sum + list.length, 0));
      console.log("Clients receiving all 100 balls:", received.filter((list) => list.length === 100).length);
      console.log(`Total broadcast duration: ${latency.toFixed(2)} ms`);

      expect(latency).toBeLessThan(1000);
    } finally {
      for (const client of clients) {
        unregisterClient(matchId, client);
        client.terminate();
      }

      if (wss) {
        wss.clients.forEach((client) => client.terminate());
        wss.close();
      }

      httpServer.closeAllConnections?.();

      if (httpServer.listening) {
        await new Promise((resolve) => httpServer.close(resolve));
      }
    }
  }, 15000);
});
