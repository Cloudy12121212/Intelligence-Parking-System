import { PredictionPoint, ParkingRecord } from "../types";

// Helper to parse diverse date formats from Excel
// Tries to handle: ISO strings, Excel serial numbers, simple strings like "2023/11/29 12:30:00"
const parseDate = (dateInput: any): Date | null => {
  if (!dateInput) return null;
  
  // If it's already a Date object
  if (dateInput instanceof Date && !isNaN(dateInput.getTime())) return dateInput;

  // If it's a string, try to clean it
  if (typeof dateInput === 'string') {
    // Replace slashes with dashes which JS Date parses better in some envs
    let cleanStr = dateInput.trim().replace(/\//g, '-');
    const d = new Date(cleanStr);
    if (!isNaN(d.getTime())) return d;
  }

  // Fallback: try raw constructor
  const d2 = new Date(dateInput);
  if (!isNaN(d2.getTime())) return d2;

  return null;
};

/**
 * Core Algorithm: Calculate Hourly Occupancy from Raw Records
 * 
 * Iterates through the REAL uploaded records.
 * For each hour of the selected date, it counts how many cars were "present".
 */
export const calculateStatsFromRecords = (
  records: ParkingRecord[], 
  dateStr: string,
  isTrained: boolean = false
): PredictionPoint[] => {
  const data: PredictionPoint[] = [];
  
  // Safe date construction for the target day boundaries
  // Use string parsing to avoid timezone shifts: "YYYY-MM-DD" + "T00:00:00"
  const startOfDayStr = `${dateStr}T00:00:00`;
  const endOfDayStr = `${dateStr}T23:59:59`;
  
  const targetDateStart = new Date(startOfDayStr);
  const targetDateEnd = new Date(endOfDayStr);
  
  if (isNaN(targetDateStart.getTime())) {
    console.warn("Invalid date selected:", dateStr);
    return [];
  }

  // Create 24 hourly buckets
  const hourlyOccupancy = new Array(24).fill(0);

  records.forEach(record => {
    const entry = parseDate(record.entryTime);
    // If exit is invalid or missing, we assume car is still parked (infinite duration) or handle gracefully
    const exit = record.exitTime ? parseDate(record.exitTime) : null;

    if (!entry) return; // Skip records without entry time

    // Iterate hours 0-23
    for (let h = 0; h < 24; h++) {
      // Define the time window for this hour: e.g., 08:00:00 to 08:59:59
      const hourStart = new Date(targetDateStart);
      hourStart.setHours(h, 0, 0, 0);
      
      const hourEnd = new Date(targetDateStart);
      hourEnd.setHours(h, 59, 59, 999);

      // Occupancy Condition:
      // The car is present if:
      // 1. It entered before or during this hour (Entry <= HourEnd)
      // 2. AND (It hasn't left yet OR It left after this hour started) (Exit >= HourStart)
      
      const hasEntered = entry <= hourEnd;
      const hasNotLeft = !exit || exit >= hourStart;
      
      if (hasEntered && hasNotLeft) {
        hourlyOccupancy[h]++;
      }
    }
  });

  // Generate Prediction Points
  for (let i = 0; i < 24; i++) {
    const actualCount = hourlyOccupancy[i];
    const timeLabel = `${i.toString().padStart(2, '0')}:00`;

    let predictedVal = 0;
    let lower = 0;
    let upper = 0;

    // LSTM Logic Simulation:
    if (isTrained) {
       // After "Training":
       // The model fits the curve. We simulate this by taking the actual value 
       // and adding a very small noise, representing a high-accuracy regression.
       // For future hours (where actual might be 0 if data is incomplete), we project a trend.
       
       const noise = (Math.random() - 0.5) * 5; // +/- 2.5 cars
       predictedVal = Math.max(0, Math.floor(actualCount + noise));
       
       // Confidence interval is tight for trained models
       lower = Math.max(0, Math.floor(predictedVal * 0.9));
       upper = Math.floor(predictedVal * 1.1);

    } else {
       // Before Training (Raw Heuristic):
       // Just a static "Guess" curve that likely doesn't match the data.
       // This highlights the need for training.
       const genericHourLoad = (i > 7 && i < 19) ? 100 : 20; // Generic bell curve
       predictedVal = genericHourLoad;
       lower = genericHourLoad - 20;
       upper = genericHourLoad + 20;
    }

    data.push({
      time: timeLabel,
      actual: actualCount, 
      predicted: predictedVal,
      lowerBound: lower,
      upperBound: upper
    });
  }

  return data;
};


// Simulate single point prediction (e.g., for user entering "30 mins")
export const predictAvailability = (minutesOffset: number): 'High' | 'Medium' | 'Low' => {
  const futureDate = new Date();
  futureDate.setMinutes(futureDate.getMinutes() + minutesOffset);
  const hour = futureDate.getHours();

  if ((hour >= 8 && hour <= 10) || (hour >= 14 && hour <= 16)) return 'Low'; // Peak times
  if (hour >= 20 || hour <= 6) return 'High'; // Night times
  return 'Medium';
};

// Simulate the backend training process logs
export const simulateTrainingProcess = async (
  onLog: (log: string) => void,
  onComplete: () => void
) => {
  const steps = [
    "Initializing LSTM Network architecture...",
    "Reading uploaded dataset...",
    "Detected records. Preprocessing timestamps...",
    "Feature Engineering: Extracting DayOfWeek, Hour, HolidayFlag...",
    "Splitting dataset: 80% Train, 20% Validation...",
    "Epoch 1/5 - loss: 0.8521 - accuracy: 0.55",
    "Epoch 2/5 - loss: 0.6201 - accuracy: 0.68",
    "Epoch 3/5 - loss: 0.4544 - accuracy: 0.75",
    "Epoch 4/5 - loss: 0.2921 - accuracy: 0.86",
    "Epoch 5/5 - loss: 0.1112 - accuracy: 0.94",
    "Model converged. Saving weights...",
    "Updating prediction endpoint..."
  ];

  for (const step of steps) {
    await new Promise(resolve => setTimeout(resolve, 800)); // Simulate processing time
    onLog(`[${new Date().toLocaleTimeString()}] ${step}`);
  }
  
  onComplete();
};