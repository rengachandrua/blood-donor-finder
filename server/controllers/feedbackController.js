const Feedback = require('../models/Feedback');

exports.submitFeedback = async (req, res) => {
  try {
    const { message, rating, name } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Feedback message is required.' });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be an integer between 1 and 5.' });
    }

    const feedback = new Feedback({
      userId: req.user.id,
      name: (name && name.trim()) || 'Anonymous',
      message: message.trim(),
      rating: numericRating,
    });

    await feedback.save();
    return res.status(201).json({ message: 'Feedback submitted successfully.', feedback });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getAllFeedback = async (req, res) => {
  try {
    const feedback = await Feedback.find()
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });
    return res.status(200).json(feedback);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
