export default function Scoreboard({ runs = 0, wickets = 0, overs = "0.0" }) { return <section><strong>{runs}/{wickets}</strong><span> ({overs} overs)</span></section>; }
