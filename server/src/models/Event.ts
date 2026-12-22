import mongoose, { Document, Schema, Types } from 'mongoose';

export type EventStatus = 'draft' | 'published' | 'cancelled';

export interface ITicketTier {
  _id: Types.ObjectId;
  name: string;
  description?: string;
  price: number; // INR (rupees)
  capacity: number;
  soldCount: number;
  remainingCount: number;
}

export interface IEvent extends Document {
  organizerId: Types.ObjectId;
  title: string;
  description: string;
  category: string;
  venue: string;
  city: string;
  startDate: Date;
  endDate: Date;
  bannerUrl?: string;
  status: EventStatus;
  ticketTiers: Types.DocumentArray<ITicketTier & Document>;
  createdAt: Date;
  updatedAt: Date;
}

const ticketTierSchema = new Schema<ITicketTier>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
    },
    soldCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    remainingCount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: true }
);

const eventSchema = new Schema<IEvent>(
  {
    organizerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    startDate: {
      type: Date,
      required: true,
      index: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    bannerUrl: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'cancelled'],
      default: 'published',
      index: true,
    },
    ticketTiers: {
      type: [ticketTierSchema],
      validate: {
        validator: (tiers: ITicketTier[]) => tiers.length > 0,
        message: 'An event must have at least one ticket tier',
      },
    },
  },
  { timestamps: true }
);

eventSchema.index({ title: 'text', description: 'text', venue: 'text', city: 'text' });

export const Event = mongoose.model<IEvent>('Event', eventSchema);
