import React from 'react';
import type { Status } from '../lib/status';
import { STATUS_LABEL, CLASSIC_DIM } from '../lib/status';
import LampLens from './LampLens';
import './ClassicTrafficLight.css';

interface ClassicTrafficLightProps {
  status: Status;
}

const LIGHTS = ['red', 'yellow', 'green'] as const;

const ClassicTrafficLight: React.FC<ClassicTrafficLightProps> = ({ status }) => {
  return (
    <div className="classic-traffic-light">
      <div className="classic-traffic-light__housing">
        {LIGHTS.map((light) => (
          <LampLens
            key={light}
            status={light}
            active={status === light}
            dimColor={CLASSIC_DIM[light]}
            size="sm"
          />
        ))}
      </div>
      <div className="classic-traffic-light__label">{STATUS_LABEL[status]}</div>
    </div>
  );
};

export default ClassicTrafficLight;
