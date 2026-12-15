import mongoose, { model, models, Document } from "mongoose";
import { Schema } from "mongoose";

interface OrderItem {
  id?: number | string;
  title: string;
  image?: string;
  color?: string;
  qty: number;
  unit: number;
  lineTotal: number;
}

export interface OrderDocument extends Document {
  orderId: string;
  fullName: string;
  email?: string;
  phone: string;
  address: string;
  province?: string;
  city?: string;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  delivery: number;
  total: number;
  emailed: boolean;
  whatsappSent: boolean;
  whatsappReason?: string;
  whatsappMessage?: string;
  whatsappSentAt?: Date | null;
  /** Customer WhatsApp reply: pending | confirmed | cancelled */
  whatsappConfirmation?: "pending" | "confirmed" | "cancelled";
  whatsappReply?: string;
  whatsappRepliedAt?: Date | null;
}

const orderSchema = new Schema(
  {
    orderId: { type: String, required: true, unique: true },
    fullName: { type: String, required: true },
    email: { type: String },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    province: { type: String },
    city: { type: String },
    notes: { type: String },
    items: { type: Array, default: [] },
    subtotal: { type: Number, required: true },
    delivery: { type: Number, required: true },
    total: { type: Number, required: true },
    emailed: { type: Boolean, default: false },
    whatsappSent: { type: Boolean, default: false },
    whatsappReason: { type: String, default: "" },
    whatsappMessage: { type: String, default: "" },
    whatsappSentAt: { type: Date, default: null },
    whatsappConfirmation: {
      type: String,
      enum: ["pending", "confirmed", "cancelled"],
      default: "pending",
    },
    whatsappReply: { type: String, default: "" },
    whatsappRepliedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const Orders = models.orders || model<OrderDocument>("orders", orderSchema);

export default Orders;
