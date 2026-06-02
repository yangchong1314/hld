import React from 'react';

type Status = 'red' | 'yellow' | 'green' | 'off';

interface TrafficLightProps {
  status: Status;
}

const colorMap: Record<string, string> = {
  red: '#ef4444',
  yellow: '#eab308',
  green: '#22c55e',
  off: '#374151',
};

const glowMap: Record<string, string> = {
  red: '0 0 15px #ef4444',
  yellow: '0 0 15px #eab308',
  green: '0 0 15px #22c55e',
  off: 'none',
};

const statusLabel: Record<Status, string> = {
  red: '停止',
  yellow: '运行中',
  green: '完成',
  off: '空闲',
};

const TrafficLight: React.FC<TrafficLightProps> = ({ status }) => {
  const lights = ['red', 'yellow', 'green'] as const;
  
  return (
    <div className="traffic-light-container">
      <div className="light-housing">
        {lights.map((light) => (
          <div
            key={light}
            className={`light-circle ${status === light ? 'active' : ''}`}
            style={{
              backgroundColor: status === light ? colorMap[light] : colorMap.off,
              boxShadow: status === light ? glowMap[light] : glowMap.off,
            }}
          />
        ))}
      </div>
      <div className="status-label">{statusLabel[status]}</div>
    </div>
  );
};

export default TrafficLight;