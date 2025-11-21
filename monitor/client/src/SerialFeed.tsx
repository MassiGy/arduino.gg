type SerialFeedProps = {
  log: string[];
};

export default function SerialFeed({ log }: SerialFeedProps) {
  return (
    <div className="serial-feed">
      <h2>Serial Monitor</h2>
      <div className="terminal">
        {log.map((line, i) => (
          <div className="line" key={i}>
            {line}
          </div>
        ))}
      </div>
    </div>
  );
}
