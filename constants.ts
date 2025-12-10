import { ParkingRecord, ParkingLotStats } from './types';

export const PARKING_LOTS: ParkingLotStats[] = [
  { id: '1', name: '同济嘉定-图书馆地下车库', capacity: 400, currentOccupied: 312, reserved: 15, prediction30min: 340, prediction1h: 380, coordinates: { x: 50, y: 50 } },
  { id: '2', name: '同济嘉定-体育中心停车场', capacity: 200, currentOccupied: 45, reserved: 5, prediction30min: 60, prediction1h: 120, coordinates: { x: 20, y: 30 } },
  { id: '3', name: '同济嘉定-行政楼前广场', capacity: 150, currentOccupied: 130, reserved: 20, prediction30min: 145, prediction1h: 110, coordinates: { x: 80, y: 60 } },
  { id: '4', name: '同济嘉定-北门访客区', capacity: 100, currentOccupied: 88, reserved: 0, prediction30min: 95, prediction1h: 98, coordinates: { x: 50, y: 10 } },
];

// Helper: 格式化数字，补零
const pad = (num: number) => num.toString().padStart(2, '0');

// Helper: 纯字符串生成指定日期的时间，避免时区偏移
const randomTimeStrOnDate = (dateStr: string, startHour: number, endHour: number): string => {
  const hour = Math.floor(startHour + Math.random() * (endHour - startHour));
  const minute = Math.floor(Math.random() * 60);
  const second = Math.floor(Math.random() * 60);
  
  // 直接拼接字符串，不经过 Date 对象转换，确保日期绝对准确
  return `${dateStr} ${pad(hour)}:${pad(minute)}:${pad(second)}`;
};

export const generateMockRecords = (count: number, dateStr?: string): ParkingRecord[] => {
  // 默认使用当前日期，或者使用传入的日期
  const targetDate = dateStr || new Date().toISOString().split('T')[0];
  
  return Array.from({ length: count }).map((_, i) => {
    // 生成进场时间 (8点到20点之间)
    const entryTime = randomTimeStrOnDate(targetDate, 8, 20);
    
    // 生成简单的离场时间 (20点到23点之间)，确保在同一天方便展示
    const exitTime = randomTimeStrOnDate(targetDate, 20, 23);

    // 计算简单的时长显示
    const h = Math.floor(Math.random() * 8) + 1;
    const m = Math.floor(Math.random() * 59);

    return {
      id: `REC-${Math.random().toString(36).substr(2, 9)}`,
      city: '上海',
      carId: Math.random().toString(36).substr(2, 15),
      licensePlate: `沪${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${Math.floor(10000 + Math.random() * 90000)}`,
      plateColor: Math.random() > 0.3 ? '蓝牌' : '绿牌',
      vehicleType: Math.random() > 0.5 ? '社会车辆' : '校内车辆',
      entryGate: '曹安路4800号右',
      entryTime: entryTime,
      exitGate: '曹安路4800号右',
      exitTime: exitTime,
      duration: `${h}小时${m}分钟`,
      fee: Math.floor(Math.random() * 50),
      parkingLotName: '同济大学嘉定校区'
    };
  });
};

// 初始化默认数据
export const MOCK_RECORDS = generateMockRecords(50);
