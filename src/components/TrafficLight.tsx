import React from 'react';
import type { Status, DisplayMode } from '../lib/status';
import PixelIndicator from './PixelIndicator';
import ClassicTrafficLight from './ClassicTrafficLight';

interface TrafficLightProps {
  status: Status;
  displayMode: DisplayMode;
}

const TrafficLight: React.FC<TrafficLightProps> = ({ status, displayMode }) => {
  if (displayMode === 'classic') {
    return <ClassicTrafficLight status={status} />;
  }
  return <PixelIndicator status={status} />;
};

export default TrafficLight;
