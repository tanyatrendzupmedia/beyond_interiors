import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
      index: true,
    },
    title: {
      type: String,
      required: [true, "Notification title is required"],
      trim: true,
      maxLength: 160,
    },
    message: {
      type: String,
      required: [true, "Notification message is required"],
      trim: true,
      maxLength: 500,
    },
    type: {
      type: String,
      enum: ["order", "installation", "promo", "info"],
      default: "info",
    },
    link: {
      type: String,
      trim: true,
      default: "",
    },
    read: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
