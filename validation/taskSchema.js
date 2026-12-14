const Joi = require("joi");

const prioritySchema = Joi.string()
  .valid("low", "medium", "high")
  .label("priority");

const taskSchema = Joi.object({
  title: Joi.string().trim().min(3).max(30).required(),
  isCompleted: Joi.boolean().default(false).not(null),
  priority: prioritySchema.default("medium"),
});

const patchTaskSchema = Joi.object({
  title: Joi.string().trim().min(3).max(30).not(null),
  isCompleted: Joi.boolean().not(null),
  priority: prioritySchema,
}).min(1);

module.exports = { taskSchema, patchTaskSchema, prioritySchema };
