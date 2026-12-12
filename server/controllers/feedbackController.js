const Feedback = require('../models/Feedback');
const { isNonEmptyString } = require('../utils/validation');

exports.submitFeedback = async (req, res) => {
  try {
    const { message, rating } = req.body;

    if (!isNonEmptyString(message)) {
      return res.status(400).json({ message: 'Feedback message is required.' });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be an integer between 1 and 5.' });
    }

    const feedback = new Feedback({
      userId: req.user.id,
      name: req.user.name,
      message: message.trim(),
      rating: numericRating,
    });

    await feedback.save();
    return res.status(201).json({ message: 'Feedback submitted successfully.', feedback });
  } catch (error) {
    console.error('Submit feedback error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.getAllFeedback = async (req, res) => {
  try {
    const feedback = await Feedback.find()
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });
    return res.status(200).json(feedback);
  } catch (error) {
    console.error('Get all feedback error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};
