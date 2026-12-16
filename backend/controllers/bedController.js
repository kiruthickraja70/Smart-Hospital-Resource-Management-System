import Bed from '../models/Bed.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { pickFields } from '../utils/pickFields.js';

const ALLOWED_BED_FIELDS = ['bedNumber', 'category', 'ward', 'notes'];

let ioInstance = null;

export const setIO = (io) => {
  ioInstance = io;
};

const emitBedUpdate = (bed, action) => {
  if (ioInstance) {
    ioInstance.to('bedDashboard').emit('bedUpdate', {
      bed: {
        _id: bed._id,
        bedNumber: bed.bedNumber,
        category: bed.category,
        ward: bed.ward,
        status: bed.status,
      },
      action,
    });
  }
};

export const getBeds = asyncHandler(async (req, res) => {
  const { category, status } = req.query;
  let query = {};
  if (category) query.category = category;
  if (status) query.status = status;

  const isStaff = req.user.role === 'admin' || req.user.role === 'doctor';
  let bedsQuery = Bed.find(query).sort({ category: 1, bedNumber: 1 });
  if (isStaff) {
    bedsQuery = bedsQuery.populate('patient', 'name phone');
  } else {
    bedsQuery = bedsQuery.select('-patient -occupiedAt -notes');
  }

  const beds = await bedsQuery;
  res.json({ success: true, count: beds.length, data: beds });
});

export const getBed = asyncHandler(async (req, res) => {
  const isStaff = req.user.role === 'admin' || req.user.role === 'doctor';
  let bedQuery = Bed.findById(req.params.id);
  if (isStaff) {
    bedQuery = bedQuery.populate('patient', 'name phone email');
  } else {
    bedQuery = bedQuery.select('-patient -occupiedAt -notes');
  }

  const bed = await bedQuery;
  if (!bed) return res.status(404).json({ success: false, message: 'Bed not found' });
  res.json({ success: true, data: bed });
});

export const createBed = asyncHandler(async (req, res) => {
  const payload = pickFields(req.body, ALLOWED_BED_FIELDS);
  const bed = await Bed.create(payload);
  emitBedUpdate(bed, 'created');
  res.status(201).json({ success: true, data: bed });
});

export const updateBed = asyncHandler(async (req, res) => {
  const payload = pickFields(req.body, ALLOWED_BED_FIELDS);
  const bed = await Bed.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true })
    .populate('patient', 'name phone');
  if (!bed) return res.status(404).json({ success: false, message: 'Bed not found' });
  emitBedUpdate(bed, 'updated');
  res.json({ success: true, data: bed });
});

export const deleteBed = asyncHandler(async (req, res) => {
  const bed = await Bed.findById(req.params.id);
  if (!bed) return res.status(404).json({ success: false, message: 'Bed not found' });
  if (bed.status === 'occupied') {
    return res.status(400).json({ success: false, message: 'Cannot delete an occupied bed. Release it first.' });
  }
  await bed.deleteOne();
  emitBedUpdate(bed, 'deleted');
  res.json({ success: true, message: 'Bed deleted successfully' });
});

export const assignBed = asyncHandler(async (req, res) => {
  const { patientId } = req.body;
  const bed = await Bed.findById(req.params.id);
  if (!bed) return res.status(404).json({ success: false, message: 'Bed not found' });
  if (bed.status === 'occupied') {
    return res.status(400).json({ success: false, message: 'Bed is already occupied' });
  }

  bed.status = 'occupied';
  bed.patient = patientId;
  bed.occupiedAt = new Date();
  await bed.save();

  const populated = await Bed.findById(bed._id).populate('patient', 'name phone');
  emitBedUpdate(populated, 'assigned');
  res.json({ success: true, data: populated });
});

export const releaseBed = asyncHandler(async (req, res) => {
  const bed = await Bed.findById(req.params.id);
  if (!bed) return res.status(404).json({ success: false, message: 'Bed not found' });
  if (bed.status === 'available') {
    return res.status(400).json({ success: false, message: 'Bed is already available' });
  }

  bed.status = 'available';
  bed.patient = null;
  bed.occupiedAt = null;
  await bed.save();

  emitBedUpdate(bed, 'released');
  res.json({ success: true, data: bed });
});

export const getBedStats = asyncHandler(async (req, res) => {
  const stats = await Bed.aggregate([
    {
      $group: {
        _id: { category: '$category', status: '$status' },
        count: { $sum: 1 },
      },
    },
  ]);

  const total = await Bed.countDocuments();
  const occupied = await Bed.countDocuments({ status: 'occupied' });
  const available = await Bed.countDocuments({ status: 'available' });

  const byCategory = {};
  for (const cat of ['ICU', 'General', 'Emergency']) {
    const catTotal = await Bed.countDocuments({ category: cat });
    const catOccupied = await Bed.countDocuments({ category: cat, status: 'occupied' });
    byCategory[cat] = { total: catTotal, occupied: catOccupied, available: catTotal - catOccupied };
  }

  res.json({
    success: true,
    data: { total, occupied, available, occupancyRate: total ? ((occupied / total) * 100).toFixed(1) : 0, byCategory, breakdown: stats },
  });
});
