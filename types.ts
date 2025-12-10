// Data model based on the user's Excel structure
export interface ParkingRecord {
  id: string;
  city?: string;
  carId?: string;
  licensePlate: string; // e.g., 沪ABL5627
  plateColor?: string;
  vehicleType?: string; // Optional, might not be in the view
  billingRule?: string; // Added: 计费规则
  
  entryGate?: string; // 入口岗亭
  entryTime: string; // 入场时间
  
  exitGate?: string | null; // 出口岗亭
  exitTime: string | null; // 出场时间
  
  duration?: string; // 停车时间
  
  fee?: number;
  parkingLotName?: string; 
  [key: string]: any; // Allow other columns from Excel
}

export interface ParkingLotStats {
  id: string;
  name: string; // e.g., "Library Underground", "North Gate Surface"
  capacity: number;
  currentOccupied: number;
  reserved: number;
  prediction30min: number; // Occupancy prediction for 30 mins later
  prediction1h: number;
  coordinates: { x: number; y: number }; // For map visualization
}

export interface PredictionPoint {
  time: string; // HH:mm
  actual: number | null; // Null if future or no data
  predicted: number;
  lowerBound: number; // Confidence interval
  upperBound: number;
}

export enum UserRole {
  MANAGER = 'MANAGER',
  USER = 'USER'
}

// --- NEW RESERVATION TYPES ---

export enum ReservationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED'
}

export interface Reservation {
  id: string;
  lotId: string;
  lotName: string;
  userName: string;
  userPhone: string;
  userPlate: string;
  arrivalMinutes: number; // e.g. 30
  status: ReservationStatus;
  createdAt: string;
}

// --- CHAT TYPES ---
export interface ChatMessage {
  id: string;
  sender: 'user' | 'manager' | 'ai';
  text: string;
  timestamp: number;
}