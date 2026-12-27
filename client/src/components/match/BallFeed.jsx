export default function BallFeed({ balls = [] }) { return <ol>{balls.map(ball => <li key={ball.seq}>Ball {ball.seq}: {ball.runs} run(s)</li>)}</ol>; }
