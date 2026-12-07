const { userSchema } = require("../validation/userSchema");
const { taskSchema, patchTaskSchema } = require("../validation/taskSchema");

describe("user object validation tests", () => {
  it("1. doesn't permit a trivial password", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bob@sample.com", password: "password" },
      { abortEarly: false },
    );

    expect(
      error.details.find((detail) => detail.context.key == "password"),
    ).toBeDefined();
  });

  it("2. requires an email", () => {
    const { error } = userSchema.validate(
      { name: "Bob", password: "StrongPassword123!" },
      { abortEarly: false },
    );

    expect(
      error.details.find((detail) => detail.context.key === "email"),
    ).toBeDefined();
  });

  it("3. does not accept an invalid email", () => {
    const { error } = userSchema.validate(
      {
        name: "Bob",
        email: "invalid-email",
        password: "StrongPassword123!",
      },
      { abortEarly: false },
    );

    expect(
      error.details.find((detail) => detail.context.key === "email"),
    ).toBeDefined();
  });

  it("4. requires a password", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bob@sample.com" },
      { abortEarly: false },
    );

    expect(
      error.details.find((detail) => detail.context.key === "password"),
    ).toBeDefined();
  });

  it("5. requires a name", () => {
    const { error } = userSchema.validate(
      {
        email: "bob@sample.com",
        password: "StrongPassword123!",
      },
      { abortEarly: false },
    );

    expect(
      error.details.find((detail) => detail.context.key === "name"),
    ).toBeDefined();
  });

  it("6. requires a valid name of 3 to 30 characters", () => {
    const names = ["Bo", "A".repeat(31)];

    const results = names.map((name) => {
      const { error } = userSchema.validate(
        {
          name,
          email: "bob@sample.com",
          password: "StrongPassword123!",
        },
        { abortEarly: false },
      );

      return Boolean(
        error?.details.find((detail) => detail.context.key === "name"),
      );
    });

    expect(results).toEqual([true, true]);
  });

  it("7. accepts a valid user object", () => {
    const { error } = userSchema.validate({
      name: "Bob",
      email: "bob@sample.com",
      password: "StrongPassword123!",
    });

    expect(error).toBeFalsy();
  });
});

describe("task object validation tests", () => {
  it("8. requires a title", () => {
    const { error } = taskSchema.validate(
      { isCompleted: false },
      { abortEarly: false },
    );

    expect(
      error.details.find((detail) => detail.context.key === "title"),
    ).toBeDefined();
  });

  it("9. requires a valid isCompleted value", () => {
    const { error } = taskSchema.validate(
      {
        title: "First task",
        isCompleted: "invalid",
      },
      { abortEarly: false },
    );

    expect(
      error.details.find((detail) => detail.context.key === "isCompleted"),
    ).toBeDefined();
  });

  it("10. defaults isCompleted to false", () => {
    const { value } = taskSchema.validate({
      title: "First task",
    });

    expect(value.isCompleted).toBe(false);
  });

  it("11. preserves an isCompleted value of true", () => {
    const { value } = taskSchema.validate({
      title: "First task",
      isCompleted: true,
    });

    expect(value.isCompleted).toBe(true);
  });
});

describe("patch task object validation tests", () => {
  it("12. does not require a title", () => {
    const { error } = patchTaskSchema.validate({
      isCompleted: true,
    });

    expect(error).toBeFalsy();
  });

  it("13. leaves isCompleted undefined when omitted", () => {
    const { value } = patchTaskSchema.validate({
      title: "Updated task",
    });

    expect(value.isCompleted).toBeUndefined();
  });
});
