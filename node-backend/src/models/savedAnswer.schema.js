import mongoose, { Schema } from "mongoose";

const savedAnswerSchema = new Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            index: true,
        },
        userRole: {
            type: String,
            enum: ["admin", "employee"],
            required: true,
        },
        chatId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "chat",
        },
        question: {
            type: String,
            required: true,
            trim: true,
        },
        answer: {
            type: String,
            required: true,
        },
        sources: {
            type: Array,
            default: [],
        },
        note: {
            type: String,
            trim: true,
            maxLength: 500,
        },
    },
    { timestamps: true }
);

const SavedAnswer = mongoose.model("savedAnswer", savedAnswerSchema);
export default SavedAnswer;
