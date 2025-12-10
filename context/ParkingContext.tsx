import React, { createContext, useState, useContext, ReactNode } from 'react';
import { ParkingRecord, Reservation, ReservationStatus, ChatMessage } from '../types';
import { getAIChatResponse } from '../services/geminiService';

interface ParkingContextType {
  // Data State
  allRecords: ParkingRecord[];
  addRecords: (newRecords: ParkingRecord[]) => void;
  clearRecords: () => void;
  
  // Model State
  isModelReady: boolean;
  setIsModelReady: (ready: boolean) => void;
  isTraining: boolean;
  setIsTraining: (training: boolean) => void;
  lastTrained: string;
  setLastTrained: (time: string) => void;
  
  // Logs State
  trainingLogs: string[];
  addLog: (log: string) => void;
  clearLogs: () => void;

  // Reservation State
  reservations: Reservation[];
  addReservation: (res: Reservation) => void;
  updateReservationStatus: (id: string, status: ReservationStatus) => void;

  // Chat State
  chatMessages: ChatMessage[];
  sendMessage: (text: string, sender: 'user' | 'manager') => void;
}

const ParkingContext = createContext<ParkingContextType | undefined>(undefined);

export const ParkingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [allRecords, setAllRecords] = useState<ParkingRecord[]>([]);
  const [isModelReady, setIsModelReady] = useState(false);
  const [isTraining, setIsTraining] = useState(false);
  const [lastTrained, setLastTrained] = useState("尚未训练");
  const [trainingLogs, setTrainingLogs] = useState<string[]>([]);
  
  // New Reservation State
  const [reservations, setReservations] = useState<Reservation[]>([]);

  // Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { id: 'welcome', sender: 'ai', text: '您好！我是同济智停 AI 助手，有什么关于嘉定校区停车的问题可以问我哦~', timestamp: Date.now() }
  ]);

  // Core Logic: Incrementally merge data
  const addRecords = (newRecords: ParkingRecord[]) => {
    setAllRecords(prev => {
      // 1. Create a Set of existing keys for fast lookup (Composite Key: Plate + EntryTime)
      const existingKeys = new Set(prev.map(r => `${r.licensePlate}|${r.entryTime}`));
      
      // 2. Filter out duplicates from new batch
      const uniqueNewRecords = newRecords.filter(r => {
        const key = `${r.licensePlate}|${r.entryTime}`;
        if (existingKeys.has(key)) return false;
        return true;
      });

      if (uniqueNewRecords.length === 0) return prev;

      // 3. Return combined array
      return [...prev, ...uniqueNewRecords];
    });

    // Whenever data changes, model needs retraining
    if (newRecords.length > 0) {
      setIsModelReady(false); 
    }
  };

  const clearRecords = () => {
    setAllRecords([]);
    setIsModelReady(false);
    setLastTrained("尚未训练");
    setTrainingLogs([]);
  };

  const addLog = (log: string) => {
    setTrainingLogs(prev => [...prev, log]);
  };

  const clearLogs = () => {
    setTrainingLogs([]);
  };

  // --- Reservation Methods ---
  const addReservation = (res: Reservation) => {
    setReservations(prev => [res, ...prev]);
  };

  const updateReservationStatus = (id: string, status: ReservationStatus) => {
    setReservations(prev => prev.map(r => 
      r.id === id ? { ...r, status } : r
    ));
  };

  // --- Chat Methods ---
  const sendMessage = async (text: string, sender: 'user' | 'manager') => {
    // 1. Add the sender's message immediately
    const newMessage: ChatMessage = {
      id: Date.now().toString(),
      sender,
      text,
      timestamp: Date.now()
    };
    setChatMessages(prev => [...prev, newMessage]);

    // 2. If it's a user message, trigger AI response
    if (sender === 'user') {
      try {
        // Simple delay to simulate typing
        // await new Promise(r => setTimeout(r, 500)); 
        
        const aiResponse = await getAIChatResponse(text);
        
        const aiMessage: ChatMessage = {
          id: (Date.now() + 1).toString(), // Ensure distinct ID
          sender: 'ai',
          text: aiResponse,
          timestamp: Date.now()
        };
        setChatMessages(prev => [...prev, aiMessage]);
      } catch (error) {
        console.error("Failed to get AI response", error);
      }
    }
  };

  return (
    <ParkingContext.Provider value={{
      allRecords,
      addRecords,
      clearRecords,
      isModelReady,
      setIsModelReady,
      isTraining,
      setIsTraining,
      lastTrained,
      setLastTrained,
      trainingLogs,
      addLog,
      clearLogs,
      reservations,
      addReservation,
      updateReservationStatus,
      chatMessages,
      sendMessage
    }}>
      {children}
    </ParkingContext.Provider>
  );
};

export const useParkingContext = () => {
  const context = useContext(ParkingContext);
  if (!context) {
    throw new Error("useParkingContext must be used within a ParkingProvider");
  }
  return context;
};