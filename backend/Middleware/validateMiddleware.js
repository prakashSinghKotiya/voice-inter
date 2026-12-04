const formatIssues = (issues) =>
    issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
    }));

export const validateBody = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: formatIssues(result.error.issues),
        });
    }

    req.body = result.data;
    return next();
};

export const validateParams = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid route parameters",
            errors: formatIssues(result.error.issues),
        });
    }

    req.params = result.data;
    return next();
};
