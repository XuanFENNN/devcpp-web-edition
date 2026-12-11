export const examples: Record<string, { name: string; content: string }> = {
  "选择排序（截图示例）": {
    name: "选择排序.c",
    content: `#include <stdio.h>

void input(int a[])
{
    int i;
    for (i = 0; i < 10; i++)
        scanf("%d", &a[i]);
}

void sort(int a[])
{
    int i, j, k, temp;

    for (i = 0; i < 9; i++)
    {
        k = i;
        for (j = i + 1; j < 10; j++)
        {
            if (a[j] < a[k])
                k = j;
        }

        temp = a[i];
        a[i] = a[k];
        a[k] = temp;
    }
}

void output(int a[])
{
    int i;
    for (i = 0; i < 10; i++)
        printf("%d ", a[i]);
    printf("\\n");
}

int main()
{
    int a[10];
    input(a);
    sort(a);
    output(a);
    return 0;
}
`,
  },
  "C Hello World": {
    name: "hello.c",
    content:
      '#include <stdio.h>\n\nint main(void)\n{\n    printf("Hello, world!\\n");\n    return 0;\n}\n',
  },
  "C++ Hello World": {
    name: "hello.cpp",
    content:
      '#include <iostream>\n\nint main()\n{\n    std::cout << "Hello, world!" << std::endl;\n    return 0;\n}\n',
  },
  两次交互输入: {
    name: "两数求和.c",
    content:
      '#include <stdio.h>\n\nint main(void)\n{\n    int a, b;\n    printf("Input a: ");\n    fflush(stdout);\n    scanf("%d", &a);\n    printf("Input b: ");\n    fflush(stdout);\n    scanf("%d", &b);\n    printf("Result: %d\\n", a + b);\n    return 0;\n}\n',
  },
  "C++ STL 排序": {
    name: "stl.cpp",
    content:
      '#include <iostream>\n#include <vector>\n#include <algorithm>\n\nint main()\n{\n    std::vector<int> a(10);\n    for (int &x : a) std::cin >> x;\n    std::sort(a.begin(), a.end());\n    for (int x : a) std::cout << x << " ";\n    std::cout << std::endl;\n    return 0;\n}\n',
  },
};
