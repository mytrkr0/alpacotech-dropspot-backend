const { CleanWebpackPlugin } = require('clean-webpack-plugin');
const path = require('path');

const config = {
  mode: 'production',
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: [{
          loader: 'ts-loader',
          options: {
              configFile: "tsconfig-prod.json"
          }
        }],
        exclude: [
          /node_modules/,
          path.resolve(__dirname, '../frontend')
        ]
      }
    ]
  },
  plugins: [
    new CleanWebpackPlugin(),
  ]
};

module.exports = config;
