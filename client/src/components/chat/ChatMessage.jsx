
export default function ChatMessage({ message, currentUserId }) {
  const isOwnMessage = String(message?.user?.id) === String(currentUserId);

  const time = message?.createdAt
    ? new Date(message.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const name = message?.user?.name || "Cricket Fan";

  const initials = name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      style={{
        display: "flex",
        justifyContent: isOwnMessage ? "flex-end" : "flex-start",
        width: "100%",
        marginBottom: "18px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: isOwnMessage ? "row-reverse" : "row",
          alignItems: "flex-end",
          gap: "9px",
          maxWidth: "85%",
        }}
      >
        {!isOwnMessage && (
          <div
            style={{
              width: "32px",
              height: "32px",
              flexShrink: 0,
              borderRadius: "50%",
              display: "grid",
              placeItems: "center",
              background: "#243c50",
              color: "#8de5c2",
              fontSize: "11px",
              fontWeight: 800,
            }}
          >
            {initials}
          </div>
        )}

        <div>
          <div
            style={{
              display: "flex",
              justifyContent: isOwnMessage ? "flex-end" : "flex-start",
              alignItems: "center",
              gap: "9px",
              marginBottom: "6px",
              padding: "0 4px",
            }}
          >
            <strong style={{ color: isOwnMessage ? "#69dfb0" : "#dce7f0", fontSize: "11px" }}>
              {isOwnMessage ? "You" : name}
            </strong>
            <span style={{ color: "#74869b", fontSize: "10px" }}>
              {time}
            </span>
          </div>

          <div
            style={{
              padding: "11px 15px",
              borderRadius: isOwnMessage
                ? "13px 13px 3px 13px"
                : "13px 13px 13px 3px",
              background: isOwnMessage
                ? "linear-gradient(135deg, #087b5b, #075b4b)"
                : "#1a2b3e",
              border: isOwnMessage
                ? "1px solid #18896b"
                : "1px solid #293d52",
              color: "#edf7f4",
              fontSize: "13px",
              lineHeight: 1.55,
              overflowWrap: "anywhere",
            }}
          >
            {message?.text}
          </div>
        </div>
      </div>
    </div>
  );
}
