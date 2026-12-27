
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import ChatMessage from "./ChatMessage";

const MATCH_ID = "demo";
const MAX_LENGTH = 500;

export default function ChatPanel({ liveMessages = [], liveMessage = null }) {
  const { user, loading: authLoading } = useAuth();

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function loadMessages() {
      try {
        const response = await api.get(
          `/api/matches/${MATCH_ID}/chat?limit=50`
        );

        if (!cancelled) {
          setMessages(response.data.messages || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError("Unable to load chat history.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadMessages();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const incoming = [
      ...liveMessages,
      ...(liveMessage ? [liveMessage] : []),
    ];

    if (!incoming.length) return;

    setMessages((previous) => {
      const existingIds = new Set(previous.map((item) => item.id));
      const newMessages = incoming.filter(
        (item) => item?.id && !existingIds.has(item.id)
      );

      if (!newMessages.length) return previous;

      return [...previous, ...newMessages].slice(-50);
    });
  }, [liveMessages, liveMessage]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages]);

  async function handleSend(event) {
    event.preventDefault();

    const cleanText = text.trim();

    if (!cleanText || sending) return;

    setSending(true);
    setError("");

    try {
      const response = await api.post(
        `/api/matches/${MATCH_ID}/chat`,
        { text: cleanText }
      );

      const savedMessage = response.data.message;

      setMessages((previous) => {
        if (previous.some((item) => item.id === savedMessage.id)) {
          return previous;
        }

        return [...previous, savedMessage].slice(-50);
      });

      setText("");
    } catch (err) {
      setError(
        err.response?.data?.error ||
        "Could not send your message. Please try again."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      className="fan-chat"
      style={{
        background: "linear-gradient(145deg, #101e30, #0d1929)",
        border: "1px solid #263b50",
        borderRadius: "13px",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "19px 20px",
          borderBottom: "1px solid #26394c",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div>
          <span className="eyebrow">JOIN THE CONVERSATION</span>
          <h3 style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: "17px",
            margin: "7px 0 4px",
            color: "#edf3f8",
          }}>
            Fan Chat
          </h3>
          <p style={{ margin: 0, color: "#91a2b5", fontSize: "11px" }}>
            Share your thoughts with cricket fans.
          </p>
        </div>

        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "7px",
            padding: "7px 10px",
            borderRadius: "20px",
            background: "#123a30",
            border: "1px solid #22694e",
            color: "#62e0aa",
            fontSize: "9px",
            fontWeight: 800,
            letterSpacing: "1px",
            whiteSpace: "nowrap",
          }}
        >
          <span style={{
            width: "7px",
            height: "7px",
            borderRadius: "50%",
            background: "#42e5a4",
            boxShadow: "0 0 8px #42e5a4",
          }} />
          LIVE
        </span>
      </div>

      <div
        style={{
          padding: "18px 16px",
          minHeight: "280px",
          maxHeight: "420px",
          overflowY: "auto",
          background: "#0b1726",
        }}
      >
        {loading ? (
          <div style={{
            textAlign: "center",
            padding: "55px 10px",
            color: "#8295a9",
            fontSize: "12px",
          }}>
            Loading conversation...
          </div>
        ) : messages.length === 0 ? (
          <div style={{
            textAlign: "center",
            padding: "55px 10px",
            color: "#91a2b5",
          }}>
            <div style={{ fontSize: "30px", marginBottom: "12px" }}>
              🏏
            </div>
            <strong style={{ color: "#dce8f2", fontSize: "13px" }}>
              The conversation starts here!
            </strong>
            <p style={{ fontSize: "11px", marginTop: "7px" }}>
              Be the first fan to share a thought.
            </p>
          </div>
        ) : (
          messages.map((message) => (
            <ChatMessage
              key={message.id}
              message={message}
              currentUserId={user?.id}
            />
          ))
        )}

        <div ref={messagesEndRef} />
      </div>

      {error && (
        <p style={{
          color: "#ff8796",
          fontSize: "11px",
          padding: "0 18px",
          margin: "8px 0",
        }}>
          {error}
        </p>
      )}

      <div
        style={{
          padding: "14px 16px",
          borderTop: "1px solid #26394c",
          background: "#111f31",
        }}
      >
        {authLoading ? (
          <p style={{ color: "#91a2b5", fontSize: "12px" }}>
            Checking your account...
          </p>
        ) : user ? (
          <form onSubmit={handleSend}>
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: "9px",
              padding: "5px 6px 5px 13px",
              borderRadius: "10px",
              background: "#0b1726",
              border: "1px solid #30465d",
            }}>
              <input
                type="text"
                value={text}
                onChange={(event) =>
                  setText(event.target.value.slice(0, MAX_LENGTH))
                }
                placeholder="Write a message..."
                maxLength={MAX_LENGTH}
                disabled={sending}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "10px 0",
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  color: "#edf3f8",
                  fontSize: "12px",
                }}
              />

              <button
                type="submit"
                disabled={!text.trim() || sending}
                style={{
                  border: "none",
                  borderRadius: "7px",
                  padding: "10px 17px",
                  background: !text.trim() || sending ? "#285348" : "#16a477",
                  color: "#ffffff",
                  fontWeight: 800,
                  fontSize: "11px",
                  cursor: !text.trim() || sending ? "not-allowed" : "pointer",
                  opacity: !text.trim() || sending ? 0.6 : 1,
                  whiteSpace: "nowrap",
                }}
              >
                {sending ? "Sending..." : "Send"}
              </button>
            </div>

            <div style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: "8px",
              padding: "0 3px",
              color: "#71869b",
              fontSize: "9px",
            }}>
              <span>Be kind. Keep it cricket.</span>
              <span>{text.length}/{MAX_LENGTH}</span>
            </div>
          </form>
        ) : (
          <p style={{ color: "#91a2b5", fontSize: "12px" }}>
            Please log in to join the conversation.
          </p>
        )}
      </div>
    </section>
  );
}
